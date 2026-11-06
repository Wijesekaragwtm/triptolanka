-- Migration 008: Atomic Webhook Transaction RPC, MFA Staff Hardening & Serverless State Persistence
-- (SYS-08, OPS-01, PAY-03, SEC-01, SEC-06, SEC-08)

-- 1. Ensure user_status and user_role enums have all required values
DO $$ BEGIN
  ALTER TYPE user_status ADD VALUE IF NOT EXISTS 'BLOCKED';
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'INFLUENCER';
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 2. Staff MFA columns on users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret_encrypted TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_codes_hash TEXT[] DEFAULT '{}'::text[] NOT NULL;

-- 3. Serverless Shared Persistence: Auth Lockouts (Rate Limiting & Lockout across instances)
CREATE TABLE IF NOT EXISTS auth_lockouts (
  key TEXT PRIMARY KEY,
  failed_attempts INT DEFAULT 1 NOT NULL,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE auth_lockouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON auth_lockouts FROM PUBLIC, anon, authenticated;
GRANT ALL ON auth_lockouts TO service_role;

-- 4. Serverless Shared Persistence: Payment Mismatch Alerts (Admin Review Queue)
CREATE TABLE IF NOT EXISTS payment_mismatch_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL,
  resolved BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payment_mismatch_order ON payment_mismatch_alerts(order_id);
ALTER TABLE payment_mismatch_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON payment_mismatch_alerts FROM PUBLIC, anon, authenticated;
GRANT ALL ON payment_mismatch_alerts TO service_role;

-- 5. Atomic Webhook Confirmation Transaction (Single Transaction RPC)
-- Locks payment record, inserts event as RECEIVED, confirms booking, issues gap-free invoice, marks PROCESSED.
-- All database objects schema-qualified with public. to prevent search_path spoofing.
-- Any error rolls back the entire transaction so the event is not left marked processed.
CREATE OR REPLACE FUNCTION confirm_payhere_webhook_tx(
  p_provider TEXT,
  p_event_id TEXT,
  p_payload_hash TEXT,
  p_order_id TEXT,
  p_received_amount_cents BIGINT,
  p_currency TEXT,
  p_merchant_id TEXT,
  p_payment_type TEXT DEFAULT 'DEPOSIT'
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_event RECORD;
  v_payment RECORD;
  v_tour RECORD;
  v_next_tour_status public.tour_status;
  v_total_paid_cents BIGINT;
  v_deposit_threshold_cents BIGINT;
  v_total_tour_cents BIGINT;
  v_invoice_num INT;
  v_invoice_ref TEXT;
BEGIN
  -- 1. Check idempotency: if event already processed, return 200 idempotent acknowledgment
  SELECT * INTO v_existing_event
  FROM public.processed_webhook_events
  WHERE provider = p_provider AND event_id = p_event_id;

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

  -- 3. Strict money and currency verification
  IF v_payment.charge_currency <> p_currency THEN
    RAISE EXCEPTION 'CURRENCY_MISMATCH: expected %, received %', v_payment.charge_currency, p_currency;
  END IF;

  IF (v_payment.charge_amount * 100)::BIGINT <> p_received_amount_cents THEN
    RAISE EXCEPTION 'AMOUNT_MISMATCH: expected % cents, received % cents', (v_payment.charge_amount * 100)::BIGINT, p_received_amount_cents;
  END IF;

  -- 4. Record event as RECEIVED (never PROCESSED before transaction completes)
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

  -- 5. Lock tour row FOR UPDATE and determine confirmation state per THE SPEC
  SELECT * INTO v_tour
  FROM public.tours
  WHERE id = v_payment.tour_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TOUR_NOT_FOUND: %', v_payment.tour_id;
  END IF;

  -- Compute total paid so far including this payment
  SELECT COALESCE(SUM((charge_amount * 100)::BIGINT), 0) + p_received_amount_cents
  INTO v_total_paid_cents
  FROM public.payments
  WHERE tour_id = v_tour.id AND status = 'CAPTURED';

  v_total_tour_cents := (COALESCE(v_tour.gross_total_usd, 0) * 100)::BIGINT;
  -- Default deposit threshold is 30% of total tour
  v_deposit_threshold_cents := (v_total_tour_cents * 30) / 100;

  -- Status progression per THE SPEC:
  -- - If already PAID_LOCKED or IN_PROGRESS: keep current status (balance payment updates balance only)
  -- - If DRAFT: transition to PAID_LOCKED ONLY when cumulative paid >= deposit threshold
  IF v_tour.status = 'PAID_LOCKED' OR v_tour.status = 'IN_PROGRESS' THEN
    v_next_tour_status := v_tour.status;
  ELSIF v_total_paid_cents >= v_deposit_threshold_cents THEN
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

  -- 7. Gap-free tax invoice creation
  UPDATE public.invoice_counters
  SET next_sequence = next_sequence + 1
  WHERE year = EXTRACT(YEAR FROM NOW())::INT
  RETURNING next_sequence - 1 INTO v_invoice_num;

  IF v_invoice_num IS NULL THEN
    INSERT INTO public.invoice_counters (year, next_sequence)
    VALUES (EXTRACT(YEAR FROM NOW())::INT, 2)
    RETURNING 1 INTO v_invoice_num;
  END IF;

  v_invoice_ref := 'INV-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || LPAD(v_invoice_num::TEXT, 5, '0');

  INSERT INTO public.invoices (
    invoice_number,
    tour_id,
    payment_id,
    recipient_name,
    recipient_country,
    subtotal_usd,
    tax_usd,
    total_usd,
    pdf_url
  ) VALUES (
    v_invoice_ref,
    v_tour.id,
    v_payment.id,
    'Verified Traveler',
    'Sri Lanka',
    v_payment.usd_amount,
    0,
    v_payment.usd_amount,
    '/invoices/' || v_invoice_ref || '.pdf'
  );

  -- 8. Mark event as PROCESSED atomically at end of transaction
  UPDATE public.processed_webhook_events
  SET status = 'PROCESSED', processed_at = NOW()
  WHERE provider = p_provider AND event_id = p_event_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'CONFIRMED',
    'tour_status', v_next_tour_status,
    'invoice_ref', v_invoice_ref,
    'order_id', p_order_id,
    'total_paid_cents', v_total_paid_cents,
    'deposit_threshold_cents', v_deposit_threshold_cents,
    'idempotent', false
  );
END;
$$;

-- Revoke all permissions from public/anon/authenticated; only server service_role can call this function
REVOKE ALL ON FUNCTION confirm_payhere_webhook_tx FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION confirm_payhere_webhook_tx TO service_role;
