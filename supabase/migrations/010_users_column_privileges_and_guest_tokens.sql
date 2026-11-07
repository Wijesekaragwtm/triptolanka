-- ==============================================================================
-- Migration 010: Column-Level Privileges, Sensitive-Column Trigger on public.users,
-- and Database-Backed Single-Use Guest Checkout Token Binding
-- (SEC-08, RBAC-01, RBAC-03, RBAC-09, Hotfix-4 Items 1 & 4)
-- ==============================================================================

-- 1. Enforce WITH CHECK on users_update_own policy (RBAC-01, RBAC-09)
DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users
  FOR UPDATE
  USING (id = auth_uid() OR is_admin())
  WITH CHECK (id = auth_uid() OR is_admin());

-- 2. Column-level privileges on public.users (Hotfix-4 Item 1)
-- Prevent non-admin / non-service_role actors from mutating security-sensitive columns:
-- role, status, mfa_enabled, totp_secret_encrypted, recovery_codes_hash, session_version,
-- mfa_enrollment_token_hash, mfa_enrollment_token_expires_at, linked_hotel_id, linked_vehicle_id, email
REVOKE UPDATE ON public.users FROM PUBLIC, anon, authenticated;

GRANT UPDATE (
  full_name,
  phone,
  avatar_url,
  residency_tier,
  nationality,
  passport_or_nic_encrypted,
  dietary_flags,
  emergency_contact_json,
  preferred_currency,
  preferred_theme,
  updated_at
) ON public.users TO authenticated;

GRANT ALL ON public.users TO service_role;

-- 3. Defense-in-depth BEFORE UPDATE trigger on public.users (Hotfix-4 Item 1 & Item 2)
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

  IF NEW.mfa_enrollment_token_hash IS DISTINCT FROM OLD.mfa_enrollment_token_hash
     OR NEW.mfa_enrollment_token_expires_at IS DISTINCT FROM OLD.mfa_enrollment_token_expires_at THEN
    RAISE EXCEPTION 'FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify MFA enrollment token columns';
  END IF;

  IF NEW.linked_hotel_id IS DISTINCT FROM OLD.linked_hotel_id
     OR NEW.linked_vehicle_id IS DISTINCT FROM OLD.linked_vehicle_id THEN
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

-- 4. Database-Backed Single-Use Guest Checkout Token Claims (Hotfix-4 Item 4)
-- Enforces via PRIMARY KEY / UNIQUE constraint on guest_id that a guest checkout token
-- can create at most one booking draft across all serverless instances, and binds
-- that guest_id strictly to its booking_ref.
CREATE TABLE IF NOT EXISTS public.guest_checkout_claims (
  guest_id TEXT PRIMARY KEY,
  booking_ref TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_guest_checkout_claims_booking_ref ON public.guest_checkout_claims(booking_ref);
CREATE INDEX IF NOT EXISTS idx_guest_checkout_claims_expires_at ON public.guest_checkout_claims(expires_at);

ALTER TABLE public.guest_checkout_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_checkout_claims FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.guest_checkout_claims TO service_role;

-- Atomic RPC for claiming a guest checkout token and cleanup of expired claims
CREATE OR REPLACE FUNCTION public.claim_guest_checkout_token_tx(
  p_guest_id TEXT,
  p_booking_ref TEXT,
  p_ttl_seconds INT DEFAULT 900
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_existing public.guest_checkout_claims%ROWTYPE;
BEGIN
  IF random() < 0.02 THEN
    DELETE FROM public.guest_checkout_claims WHERE expires_at < v_now;
  END IF;

  INSERT INTO public.guest_checkout_claims (guest_id, booking_ref, expires_at, created_at)
  VALUES (
    p_guest_id,
    p_booking_ref,
    v_now + (p_ttl_seconds || ' seconds')::INTERVAL,
    v_now
  )
  ON CONFLICT (guest_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT * INTO v_existing
    FROM public.guest_checkout_claims
    WHERE guest_id = p_guest_id;

    RETURN jsonb_build_object(
      'claimed', false,
      'reason', 'GUEST_TOKEN_ALREADY_USED',
      'bound_booking_ref', v_existing.booking_ref
    );
  END IF;

  RETURN jsonb_build_object(
    'claimed', true,
    'guest_id', p_guest_id,
    'booking_ref', p_booking_ref
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_guest_checkout_token_tx FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_guest_checkout_token_tx TO service_role;
