-- ==============================================================================
-- Migration 009: Database-Backed Admin Bootstrap, Session Revocation,
-- Serverless Rate Limiting & Alert Resolution (SEC-08, OPS-01, FIND-01..FIND-05)
-- ==============================================================================

-- 1. Ensure session_version column exists on users for immediate revocation (SEC-08)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS mfa_enrollment_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS mfa_enrollment_token_expires_at TIMESTAMPTZ;

-- 2. Database-backed OTP store for Admin Bootstrap & Staff MFA Enrollment (SEC-08)
CREATE TABLE IF NOT EXISTS public.admin_bootstrap_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier TEXT NOT NULL, -- e.g. "email:owner@domain.com" or "phone:+94..."
  code_hash TEXT NOT NULL,  -- SHA-256 of the 6-digit verification code
  channel TEXT NOT NULL CHECK (channel IN ('EMAIL', 'SMS')),
  expires_at TIMESTAMPTZ NOT NULL, -- 10-minute expiry
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_bootstrap_otps_identifier ON public.admin_bootstrap_otps(identifier);
ALTER TABLE public.admin_bootstrap_otps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_bootstrap_otps FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_bootstrap_otps TO service_role;

-- 3. Serverless Shared Rate Limiting Table (PERF-01, SEC-06)
CREATE TABLE IF NOT EXISTS public.serverless_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_exp ON public.serverless_rate_limits(expires_at);
ALTER TABLE public.serverless_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.serverless_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.serverless_rate_limits TO service_role;

-- Rate limiting RPC function that increments and validates window limits serverless-safe
CREATE OR REPLACE FUNCTION public.check_and_increment_rate_limit(
  p_key TEXT,
  p_max_requests INT,
  p_window_seconds INT
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_rec public.serverless_rate_limits%ROWTYPE;
  v_allowed BOOLEAN := true;
  v_remaining INT := 0;
BEGIN
  -- Cleanup expired keys occasionally (1% chance)
  IF random() < 0.01 THEN
    DELETE FROM public.serverless_rate_limits WHERE expires_at < v_now;
  END IF;

  SELECT * INTO v_rec
  FROM public.serverless_rate_limits
  WHERE key = p_key
  FOR UPDATE;

  IF NOT FOUND OR v_rec.expires_at <= v_now THEN
    -- Insert or reset window
    INSERT INTO public.serverless_rate_limits (key, count, window_start, expires_at)
    VALUES (p_key, 1, v_now, v_now + (p_window_seconds || ' seconds')::INTERVAL)
    ON CONFLICT (key) DO UPDATE SET
      count = 1,
      window_start = v_now,
      expires_at = v_now + (p_window_seconds || ' seconds')::INTERVAL;
    
    v_allowed := true;
    v_remaining := p_max_requests - 1;
  ELSE
    IF v_rec.count >= p_max_requests THEN
      v_allowed := false;
      v_remaining := 0;
    ELSE
      UPDATE public.serverless_rate_limits
      SET count = count + 1
      WHERE key = p_key;
      
      v_allowed := true;
      v_remaining := p_max_requests - (v_rec.count + 1);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'allowed', v_allowed,
    'remaining', v_remaining,
    'reset_seconds', EXTRACT(EPOCH FROM (COALESCE(v_rec.expires_at, v_now + (p_window_seconds || ' seconds')::INTERVAL) - v_now))::INT
  );
END;
$$;

-- Scheduled / deterministic cleanup function for expired rate limits
CREATE OR REPLACE FUNCTION public.cleanup_expired_rate_limits()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_deleted INT := 0;
BEGIN
  DELETE FROM public.serverless_rate_limits
  WHERE expires_at < timezone('utc'::text, now());
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_increment_rate_limit FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_increment_rate_limit TO service_role;
REVOKE ALL ON FUNCTION public.cleanup_expired_rate_limits FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_rate_limits TO service_role;

-- 4. Payment Mismatch Alert Resolution Columns (FIND-05)
ALTER TABLE public.payment_mismatch_alerts
  ADD COLUMN IF NOT EXISTS resolution_action TEXT,
  ADD COLUMN IF NOT EXISTS resolution_reason TEXT,
  ADD COLUMN IF NOT EXISTS resolved_by UUID REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

-- 5. Dynamic Deposit Threshold Setting in app_settings (Section 6.2)
INSERT INTO public.app_settings (key, value, description)
VALUES ('deposit_threshold_percent', '30'::jsonb, 'Standard deposit threshold percentage required to lock booking (Section 6.2)')
ON CONFLICT (key) DO NOTHING;

-- 6. Atomic Admin Bootstrap Procedure with PostgreSQL Advisory Mutex Lock (OSC-2, WS1)
-- Password is set strictly via Supabase Auth Admin API; public.users never stores password hashes.
CREATE OR REPLACE FUNCTION public.claim_admin_bootstrap_tx(
  p_email TEXT,
  p_phone TEXT,
  p_full_name TEXT,
  p_email_code TEXT,
  p_phone_code TEXT DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_lock_key BIGINT := hashtext('pearlians_admin_bootstrap_mutex');
  v_existing_admin public.users%ROWTYPE;
  v_email_otp public.admin_bootstrap_otps%ROWTYPE;
  v_phone_otp public.admin_bootstrap_otps%ROWTYPE;
  v_new_user_id UUID := gen_random_uuid();
  v_email_hash TEXT := encode(digest(p_email_code, 'sha256'), 'hex');
BEGIN
  -- 1. Acquire transaction-level advisory lock to serialize concurrent calls
  PERFORM pg_advisory_xact_lock(v_lock_key);

  -- 2. Authoritative check: ensure NO admin already exists
  SELECT * INTO v_existing_admin
  FROM public.users
  WHERE role = 'ADMIN'
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'ADMIN_ALREADY_EXISTS';
  END IF;

  -- 3. Verify Email OTP from database (10-minute expiry, max 5 attempts)
  SELECT * INTO v_email_otp
  FROM public.admin_bootstrap_otps
  WHERE identifier = 'email:' || lower(trim(p_email))
    AND verified = false
    AND expires_at > timezone('utc'::text, now())
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'OTP_NOT_FOUND_OR_EXPIRED';
  END IF;

  IF v_email_otp.attempts >= v_email_otp.max_attempts THEN
    RAISE EXCEPTION 'MAX_OTP_ATTEMPTS_EXCEEDED';
  END IF;

  UPDATE public.admin_bootstrap_otps
  SET attempts = attempts + 1, updated_at = timezone('utc'::text, now())
  WHERE id = v_email_otp.id;

  IF v_email_otp.code_hash <> v_email_hash THEN
    RAISE EXCEPTION 'INVALID_EMAIL_OTP_CODE';
  END IF;

  UPDATE public.admin_bootstrap_otps
  SET verified = true, updated_at = timezone('utc'::text, now())
  WHERE id = v_email_otp.id;

  -- 4. Verify Phone OTP if supplied
  IF p_phone_code IS NOT NULL THEN
    SELECT * INTO v_phone_otp
    FROM public.admin_bootstrap_otps
    WHERE identifier = 'phone:' || regexp_replace(p_phone, '\D', '', 'g')
      AND verified = false
      AND expires_at > timezone('utc'::text, now())
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PHONE_OTP_NOT_FOUND_OR_EXPIRED';
    END IF;

    IF v_phone_otp.attempts >= v_phone_otp.max_attempts THEN
      RAISE EXCEPTION 'MAX_PHONE_OTP_ATTEMPTS_EXCEEDED';
    END IF;

    UPDATE public.admin_bootstrap_otps
    SET attempts = attempts + 1, updated_at = timezone('utc'::text, now())
    WHERE id = v_phone_otp.id;

    IF v_phone_otp.code_hash <> encode(digest(p_phone_code, 'sha256'), 'hex') THEN
      RAISE EXCEPTION 'INVALID_PHONE_OTP_CODE';
    END IF;

    UPDATE public.admin_bootstrap_otps
    SET verified = true, updated_at = timezone('utc'::text, now())
    WHERE id = v_phone_otp.id;
  END IF;

  -- 5. Insert single authoritative ADMIN account
  INSERT INTO public.users (
    id,
    email,
    phone,
    full_name,
    role,
    status,
    mfa_enabled,
    session_version,
    created_at,
    updated_at
  ) VALUES (
    v_new_user_id,
    lower(trim(p_email)),
    p_phone,
    p_full_name,
    'ADMIN'::public.user_role,
    'ACTIVE'::public.user_status,
    false,
    1,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  );

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_new_user_id,
    'email', lower(trim(p_email)),
    'role', 'ADMIN',
    'mfa_enabled', false,
    'session_version', 1
  );
END;
$$;

-- 7. Updated confirm_payhere_webhook_tx reading deposit threshold from app_settings
-- and converting foreign currency payments via locked exchange rate (Section 6.2 & 12)
CREATE OR REPLACE FUNCTION public.confirm_payhere_webhook_tx(
  p_provider TEXT,
  p_event_id TEXT,
  p_payload_hash TEXT,
  p_order_id TEXT,
  p_received_amount_cents BIGINT,
  p_currency TEXT,
  p_merchant_id TEXT DEFAULT NULL,
  p_payment_type TEXT DEFAULT 'DEPOSIT'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing_event public.processed_webhook_events%ROWTYPE;
  v_payment public.payments%ROWTYPE;
  v_tour public.tours%ROWTYPE;
  v_total_paid_usd_cents BIGINT := 0;
  v_this_payment_usd_cents BIGINT := 0;
  v_total_tour_cents BIGINT := 0;
  v_deposit_threshold_pct NUMERIC := 30;
  v_deposit_threshold_cents BIGINT := 0;
  v_next_tour_status public.tour_status;
  v_invoice_seq INT;
  v_invoice_num TEXT;
BEGIN
  -- 1. Check idempotency
  SELECT * INTO v_existing_event
  FROM public.processed_webhook_events
  WHERE provider = p_provider AND event_id = p_event_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_event.status = 'PROCESSED' THEN
      RETURN jsonb_build_object(
        'success', true,
        'status', 'ALREADY_PROCESSED',
        'idempotent', true,
        'order_id', p_order_id
      );
    END IF;
  END IF;

  -- 2. Lock payment record FOR UPDATE
  SELECT * INTO v_payment
  FROM public.payments
  WHERE gateway_ref = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT_NOT_FOUND: %', p_order_id;
  END IF;

  -- 3. Strict money and currency verification against checkout lock
  IF v_payment.charge_currency <> p_currency THEN
    RAISE EXCEPTION 'CURRENCY_MISMATCH: expected %, received %', v_payment.charge_currency, p_currency;
  END IF;

  IF (v_payment.charge_amount * 100)::BIGINT <> p_received_amount_cents THEN
    RAISE EXCEPTION 'AMOUNT_MISMATCH: expected % cents, received % cents', (v_payment.charge_amount * 100)::BIGINT, p_received_amount_cents;
  END IF;

  -- 4. Record event as RECEIVED
  INSERT INTO public.processed_webhook_events (
    provider,
    event_id,
    payload_hash,
    status,
    received_at
  ) VALUES (
    p_provider,
    p_event_id,
    p_payload_hash,
    'RECEIVED',
    NOW()
  )
  ON CONFLICT (provider, event_id)
  DO UPDATE SET payload_hash = EXCLUDED.payload_hash, status = 'RECEIVED';

  -- 5. Lock tour row FOR UPDATE
  SELECT * INTO v_tour
  FROM public.tours
  WHERE id = v_payment.tour_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TOUR_NOT_FOUND: %', v_payment.tour_id;
  END IF;

  -- Dynamic deposit threshold from app_settings (Section 6.2)
  SELECT COALESCE((value #>> '{}')::NUMERIC, 30)
  INTO v_deposit_threshold_pct
  FROM public.app_settings
  WHERE key = 'deposit_threshold_percent';

  IF v_deposit_threshold_pct IS NULL THEN
    v_deposit_threshold_pct := 30;
  END IF;

  -- Convert payment to contract currency (USD) using checkout-locked amount
  v_this_payment_usd_cents := (COALESCE(v_payment.usd_amount, p_received_amount_cents / 100.0) * 100)::BIGINT;

  SELECT COALESCE(SUM((usd_amount * 100)::BIGINT), 0) + v_this_payment_usd_cents
  INTO v_total_paid_usd_cents
  FROM public.payments
  WHERE tour_id = v_tour.id AND status = 'CAPTURED';

  v_total_tour_cents := (COALESCE(v_tour.gross_total_usd, 0) * 100)::BIGINT;
  v_deposit_threshold_cents := ((v_total_tour_cents * v_deposit_threshold_pct) / 100)::BIGINT;

  -- Status progression per THE SPEC:
  -- - If already PAID_LOCKED or IN_PROGRESS: keep current status
  -- - If DRAFT: transition to PAID_LOCKED ONLY when cumulative paid in contract currency >= deposit threshold
  IF v_tour.status = 'PAID_LOCKED' OR v_tour.status = 'IN_PROGRESS' THEN
    v_next_tour_status := v_tour.status;
  ELSIF v_total_paid_usd_cents >= v_deposit_threshold_cents THEN
    v_next_tour_status := 'PAID_LOCKED'::public.tour_status;
  ELSE
    v_next_tour_status := 'DRAFT'::public.tour_status;
  END IF;

  UPDATE public.tours
  SET status = v_next_tour_status, updated_at = NOW()
  WHERE id = v_tour.id;

  -- 6. Mark payment as CAPTURED
  UPDATE public.payments
  SET status = 'CAPTURED', updated_at = NOW()
  WHERE id = v_payment.id;

  -- 7. Issue formal tax invoice
  INSERT INTO public.invoice_counters (year, last_sequence)
  VALUES (EXTRACT(YEAR FROM NOW())::INT, 1)
  ON CONFLICT (year)
  DO UPDATE SET last_sequence = public.invoice_counters.last_sequence + 1
  RETURNING last_sequence INTO v_invoice_seq;

  v_invoice_num := 'INV-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || LPAD(v_invoice_seq::TEXT, 5, '0');

  INSERT INTO public.invoices (
    tour_id,
    invoice_number,
    invoice_type,
    amount_usd,
    tax_usd,
    pdf_path,
    created_at
  ) VALUES (
    v_tour.id,
    v_invoice_num,
    'TAX_INVOICE',
    (p_received_amount_cents / 100.0),
    0.00,
    '/invoices/' || v_invoice_num || '.pdf',
    NOW()
  );

  -- 8. Mark processed_webhook_events as PROCESSED atomically
  UPDATE public.processed_webhook_events
  SET status = 'PROCESSED', processed_at = NOW()
  WHERE provider = p_provider AND event_id = p_event_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'CONFIRMED',
    'order_id', p_order_id,
    'invoice_number', v_invoice_num,
    'tour_status', v_next_tour_status,
    'total_paid_usd_cents', v_total_paid_usd_cents,
    'deposit_threshold_pct', v_deposit_threshold_pct
  );
END;
$$;


-- 8. Protect security-sensitive columns on public.users from self-update (Hotfix-3 Item 4)
-- Prevents any non-admin / non-service_role actor from mutating role, status, mfa_enabled,
-- totp_secret_encrypted, recovery_codes_hash, session_version, linked_hotel_id, or linked_vehicle_id.
REVOKE UPDATE (
  role,
  status,
  mfa_enabled,
  totp_secret_encrypted,
  recovery_codes_hash,
  session_version,
  mfa_enrollment_token_hash,
  mfa_enrollment_token_expires_at,
  linked_hotel_id,
  linked_vehicle_id
) ON public.users FROM PUBLIC, anon, authenticated;

GRANT UPDATE (
  full_name,
  phone,
  whatsapp,
  country,
  preferred_currency,
  preferred_language,
  passport_or_nic_encrypted,
  updated_at
) ON public.users TO authenticated;

GRANT ALL ON public.users TO service_role;

CREATE OR REPLACE FUNCTION public.trg_users_protect_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_jwt_role TEXT := NULLIF(current_setting('request.jwt.claim.role', true), '');
BEGIN
  -- Allow privileged database/server roles or verified ADMIN JWT claims
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') OR v_jwt_role = 'ADMIN' THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.role';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.status';
  END IF;

  IF NEW.mfa_enabled IS DISTINCT FROM OLD.mfa_enabled THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.mfa_enabled';
  END IF;

  IF NEW.totp_secret_encrypted IS DISTINCT FROM OLD.totp_secret_encrypted THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.totp_secret_encrypted';
  END IF;

  IF NEW.recovery_codes_hash IS DISTINCT FROM OLD.recovery_codes_hash THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.recovery_codes_hash';
  END IF;

  IF NEW.session_version IS DISTINCT FROM OLD.session_version THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.session_version';
  END IF;

  IF NEW.linked_hotel_id IS DISTINCT FROM OLD.linked_hotel_id OR NEW.linked_vehicle_id IS DISTINCT FROM OLD.linked_vehicle_id THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify partner link columns';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_protect_sensitive_columns ON public.users;
CREATE TRIGGER users_protect_sensitive_columns
BEFORE UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.trg_users_protect_sensitive_columns();
