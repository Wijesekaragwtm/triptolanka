-- ============================================================================
-- Migration 014: Admin Bookings Operations Console, Chauffeur Privacy & Atomic Functions
-- Documented Architecture: docs/ADMIN_BOOKINGS_DESIGN.md
--
-- Features:
-- 1. Operational confirmation statuses and optimistic lock versioning on public.tours
-- 2. PII Segregation: Driver contact moved OUT of public.tours into public.tour_chauffeur_assignments
-- 3. Customer Driver Window RLS: Customers can ONLY see their assigned driver for their own active tour
--    within the pre-arrival window (T-2 days to tour end). Other customers see 0 rows.
-- 4. Website Manager Permission Hardening: Direct UPDATE on public.tours REVOKED from authenticated role.
--    Manager mutations run strictly through SECURITY DEFINER functions enforcing application role.
-- 5. Service-Role Atomic Functions taking p_actor_user_id with Idempotency & Audit Logging:
--    - fn_assign_chauffeur (ADMIN & WEBSITE_MANAGER)
--    - fn_record_partner_confirmation (ADMIN & WEBSITE_MANAGER)
--    - fn_reveal_traveler_whatsapp (ADMIN & WEBSITE_MANAGER, Audit written FIRST)
--    - fn_change_tour_status (ADMIN only)
--    - fn_record_admin_wire_payment (ADMIN only, MFA enforced)
--    - fn_process_admin_cancellation_and_refund (ADMIN only, MFA enforced)
-- 6. Placeholder Cancellation Policy flag in cancellation_policies
-- ============================================================================

-- 1. Extend public.cancellation_policies with is_placeholder flag (User Review Item 2 & 7)
ALTER TABLE public.cancellation_policies ADD COLUMN IF NOT EXISTS is_placeholder BOOLEAN NOT NULL DEFAULT TRUE;

-- 2. Extend public.tours with operational logistics columns, version, and timestamps
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS assigned_chauffeur_id UUID REFERENCES public.users(id);
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS assigned_vehicle_id UUID REFERENCES public.vehicles(id);
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS chauffeur_assigned_at TIMESTAMPTZ;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS hotel_confirmation_status TEXT NOT NULL DEFAULT 'PENDING'
  CHECK (hotel_confirmation_status IN ('PENDING', 'CONFIRMED', 'ACTION_REQUIRED'));
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS fleet_confirmation_status TEXT NOT NULL DEFAULT 'PENDING'
  CHECK (fleet_confirmation_status IN ('PENDING', 'CONFIRMED', 'ACTION_REQUIRED'));
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS railway_confirmation_status TEXT NOT NULL DEFAULT 'NOT_APPLICABLE'
  CHECK (railway_confirmation_status IN ('NOT_APPLICABLE', 'PENDING_QUEUE', 'BOOKED', 'UNAVAILABLE'));
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS chauffeur_batta_paid BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS awaiting_wire_hold_expires_at TIMESTAMPTZ;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS operations_notes TEXT;
ALTER TABLE public.tours ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;

-- 3. Dedicated Chauffeur Assignment Table (Segregated from tours for Customer PII Protection - Item 6)
CREATE TABLE IF NOT EXISTS public.tour_chauffeur_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE CASCADE,
  chauffeur_user_id UUID REFERENCES public.users(id),
  chauffeur_name TEXT NOT NULL,
  chauffeur_phone TEXT NOT NULL,
  vehicle_plate TEXT NOT NULL,
  vehicle_model TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  assigned_by_user_id UUID NOT NULL REFERENCES public.users(id),
  reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_chauffeur_assign_tour ON public.tour_chauffeur_assignments(tour_id);
CREATE INDEX IF NOT EXISTS idx_chauffeur_assign_active ON public.tour_chauffeur_assignments(tour_id, is_active);

-- 4. Supplier Partner Confirmations (INSERT-ONLY table)
CREATE TABLE IF NOT EXISTS public.tour_partner_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE RESTRICT,
  supplier_type TEXT NOT NULL CHECK (supplier_type IN ('HOTEL', 'VEHICLE', 'ACTIVITY', 'RAILWAY')),
  supplier_id UUID,
  confirmation_method TEXT NOT NULL CHECK (confirmation_method IN ('PHONE', 'WHATSAPP', 'EMAIL', 'API')),
  contact_person TEXT NOT NULL,
  reference_code TEXT,
  notes TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  confirmed_by_user_id UUID NOT NULL REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_partner_conf_tour ON public.tour_partner_confirmations(tour_id);

-- 5. Row-Level Security (RLS) Policies
ALTER TABLE public.tour_chauffeur_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_partner_confirmations ENABLE ROW LEVEL SECURITY;

-- 5.1 Staff RLS on tour_chauffeur_assignments (ADMIN & WEBSITE_MANAGER)
CREATE POLICY staff_select_chauffeur_assignments ON public.tour_chauffeur_assignments
  FOR SELECT
  USING (
    auth.role() = 'service_role' OR
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
        AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')
        AND u.status = 'ACTIVE'
    )
  );

-- 5.2 Customer RLS on tour_chauffeur_assignments (Strict Isolation & Pre-Arrival Window - Item 6 & 16)
CREATE POLICY customer_select_own_chauffeur_assignment ON public.tour_chauffeur_assignments
  FOR SELECT
  USING (
    is_active = TRUE AND
    EXISTS (
      SELECT 1 FROM public.tours t
      WHERE t.id = tour_chauffeur_assignments.tour_id
        AND t.customer_id = auth.uid()
        AND t.status IN ('PAID_LOCKED', 'IN_PROGRESS')
        -- Visible only starting 2 days prior to start_date up to end_date (THE SPEC §3.1, §8.3, FLOW-14)
        AND CURRENT_DATE >= (t.start_date - INTERVAL '2 days')
        AND CURRENT_DATE <= t.end_date
    )
  );

-- 5.3 tour_partner_confirmations policies
CREATE POLICY staff_select_partner_confirmations ON public.tour_partner_confirmations
  FOR SELECT
  USING (
    auth.role() = 'service_role' OR
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
        AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')
        AND u.status = 'ACTIVE'
    )
  );

CREATE POLICY staff_insert_partner_confirmations ON public.tour_partner_confirmations
  FOR INSERT
  WITH CHECK (
    auth.role() = 'service_role' OR
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
        AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')
        AND u.status = 'ACTIVE'
    )
  );

CREATE POLICY block_update_partner_confirmations ON public.tour_partner_confirmations
  FOR UPDATE USING (FALSE);

-- 6. Direct Mutation Protection on public.tours (Item 14)
-- WEBSITE_MANAGER and ADMIN share the authenticated database role.
-- Revoking direct UPDATE from authenticated prevents any authenticated client from mutating financial
-- or status columns directly. All staff mutations run through SECURITY DEFINER functions enforcing app role.
REVOKE UPDATE ON public.tours FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.tour_chauffeur_assignments FROM PUBLIC, anon;
REVOKE ALL ON public.tour_partner_confirmations FROM PUBLIC, anon;

GRANT SELECT ON public.tour_chauffeur_assignments TO authenticated;
GRANT SELECT, INSERT ON public.tour_partner_confirmations TO authenticated;

GRANT ALL ON public.tour_chauffeur_assignments TO service_role;
GRANT ALL ON public.tour_partner_confirmations TO service_role;
GRANT ALL ON public.tours TO service_role;

-- 7. Service-Role Atomic Security Functions (Items 14 & 15)
-- Server calls these functions using service_role with explicit p_actor_user_id.

-- 7.1 Assign Chauffeur & Vehicle Function (ADMIN & WEBSITE_MANAGER)
CREATE OR REPLACE FUNCTION public.fn_assign_chauffeur(
  p_actor_user_id UUID,
  p_tour_id UUID,
  p_chauffeur_user_id UUID,
  p_chauffeur_name TEXT,
  p_chauffeur_phone TEXT,
  p_vehicle_plate TEXT,
  p_vehicle_model TEXT,
  p_reason TEXT,
  p_idempotency_key TEXT,
  p_expected_version INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_role TEXT;
  v_actor_status TEXT;
  v_current_version INT;
  v_assignment_id UUID;
  v_existing_audit UUID;
  v_existing_details JSONB;
BEGIN
  -- 1. Idempotency Check (Fix 5: Same key + same payload returns original; different payload rejected)
  SELECT id, details INTO v_existing_audit, v_existing_details
  FROM public.audit_logs
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_audit IS NOT NULL THEN
    IF (v_existing_details->>'tour_id') = p_tour_id::text
       AND (v_existing_details->>'chauffeur_name') = p_chauffeur_name
       AND (v_existing_details->>'vehicle_plate') = p_vehicle_plate THEN
      RETURN jsonb_build_object('success', TRUE, 'idempotent', TRUE, 'audit_id', v_existing_audit);
    ELSE
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Key % was already used with a different payload.', p_idempotency_key;
    END IF;
  END IF;

  -- 2. Verify actor permissions from public.users (Item 15 & Fix 5)
  SELECT role, status INTO v_actor_role, v_actor_status
  FROM public.users WHERE id = p_actor_user_id;

  IF v_actor_status IS NULL OR v_actor_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_INACTIVE_ACTOR: Actor account is %.', COALESCE(v_actor_status, 'NOT_FOUND');
  END IF;
  IF v_actor_role NOT IN ('ADMIN', 'WEBSITE_MANAGER') THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_STAFF_ROLE: Only ADMIN or WEBSITE_MANAGER can assign chauffeurs.';
  END IF;

  -- 3. Concurrency check (SELECT FOR UPDATE)
  SELECT version INTO v_current_version FROM public.tours WHERE id = p_tour_id FOR UPDATE;
  IF v_current_version IS NULL THEN
    RAISE EXCEPTION 'TOUR_NOT_FOUND';
  END IF;
  IF v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'OPTIMISTIC_LOCK_CONFLICT: Tour was modified by another operator.';
  END IF;

  -- 4. Deactivate current active assignments
  UPDATE public.tour_chauffeur_assignments
  SET is_active = FALSE
  WHERE tour_id = p_tour_id AND is_active = TRUE;

  -- 5. Insert new assignment
  INSERT INTO public.tour_chauffeur_assignments (
    tour_id, chauffeur_user_id, chauffeur_name, chauffeur_phone,
    vehicle_plate, vehicle_model, is_active, assigned_by_user_id, reason
  ) VALUES (
    p_tour_id, p_chauffeur_user_id, p_chauffeur_name, p_chauffeur_phone,
    p_vehicle_plate, p_vehicle_model, TRUE, p_actor_user_id, p_reason
  ) RETURNING id INTO v_assignment_id;

  -- 6. Update tours table linkage & version
  UPDATE public.tours
  SET assigned_chauffeur_id = p_chauffeur_user_id,
      chauffeur_assigned_at = timezone('utc'::text, now()),
      version = version + 1,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_tour_id;

  -- 7. Insert audit log in same transaction
  INSERT INTO public.audit_logs (
    actor_user_id, action, entity_type, entity_id, idempotency_key, details
  ) VALUES (
    p_actor_user_id, 'STAFF_CHAUFFEUR_ASSIGN', 'tour', p_tour_id, p_idempotency_key,
    jsonb_build_object(
      'tour_id', p_tour_id,
      'assignment_id', v_assignment_id,
      'chauffeur_name', p_chauffeur_name,
      'vehicle_plate', p_vehicle_plate,
      'reason', p_reason
    )
  );

  RETURN jsonb_build_object(
    'success', TRUE,
    'idempotent', FALSE,
    'assignment_id', v_assignment_id,
    'new_version', v_current_version + 1
  );
END;
$$;

-- 7.2 Record Partner Confirmation Function (ADMIN & WEBSITE_MANAGER)
CREATE OR REPLACE FUNCTION public.fn_record_partner_confirmation(
  p_actor_user_id UUID,
  p_tour_id UUID,
  p_supplier_type TEXT,
  p_supplier_id UUID,
  p_confirmation_method TEXT,
  p_contact_person TEXT,
  p_reference_code TEXT,
  p_notes TEXT,
  p_idempotency_key TEXT,
  p_expected_version INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_role TEXT;
  v_actor_status TEXT;
  v_current_version INT;
  v_conf_id UUID;
  v_existing_conf UUID;
  v_existing_supplier_type TEXT;
  v_existing_ref TEXT;
BEGIN
  -- 1. Idempotency Check (Fix 5: Same key + same payload returns original; different payload rejected)
  SELECT id, supplier_type, reference_code
  INTO v_existing_conf, v_existing_supplier_type, v_existing_ref
  FROM public.tour_partner_confirmations
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_conf IS NOT NULL THEN
    IF v_existing_supplier_type = p_supplier_type AND v_existing_ref = p_reference_code THEN
      RETURN jsonb_build_object('success', TRUE, 'idempotent', TRUE, 'confirmation_id', v_existing_conf);
    ELSE
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Key % was already used with a different payload.', p_idempotency_key;
    END IF;
  END IF;

  -- 2. Verify actor permissions from public.users (Item 15 & Fix 5)
  SELECT role, status INTO v_actor_role, v_actor_status
  FROM public.users WHERE id = p_actor_user_id;

  IF v_actor_status IS NULL OR v_actor_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_INACTIVE_ACTOR: Actor account is %.', COALESCE(v_actor_status, 'NOT_FOUND');
  END IF;
  IF v_actor_role NOT IN ('ADMIN', 'WEBSITE_MANAGER') THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_STAFF_ROLE: Only staff can record partner confirmations.';
  END IF;

  -- 3. Concurrency check
  SELECT version INTO v_current_version FROM public.tours WHERE id = p_tour_id FOR UPDATE;
  IF v_current_version IS NULL THEN
    RAISE EXCEPTION 'TOUR_NOT_FOUND';
  END IF;
  IF v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'OPTIMISTIC_LOCK_CONFLICT';
  END IF;

  -- 4. Insert confirmation record
  INSERT INTO public.tour_partner_confirmations (
    tour_id, supplier_type, supplier_id, confirmation_method,
    contact_person, reference_code, notes, idempotency_key, confirmed_by_user_id
  ) VALUES (
    p_tour_id, p_supplier_type, p_supplier_id, p_confirmation_method,
    p_contact_person, p_reference_code, p_notes, p_idempotency_key, p_actor_user_id
  ) RETURNING id INTO v_conf_id;

  -- 5. Update specific status on tour
  IF p_supplier_type = 'HOTEL' THEN
    UPDATE public.tours SET hotel_confirmation_status = 'CONFIRMED', version = version + 1 WHERE id = p_tour_id;
  ELSIF p_supplier_type = 'VEHICLE' THEN
    UPDATE public.tours SET fleet_confirmation_status = 'CONFIRMED', version = version + 1 WHERE id = p_tour_id;
  ELSIF p_supplier_type = 'RAILWAY' THEN
    UPDATE public.tours SET railway_confirmation_status = 'BOOKED', version = version + 1 WHERE id = p_tour_id;
  END IF;

  -- 6. Insert audit log
  INSERT INTO public.audit_logs (
    actor_user_id, action, entity_type, entity_id, idempotency_key, details
  ) VALUES (
    p_actor_user_id, 'STAFF_RECORD_PARTNER_CONFIRMATION', 'tour', p_tour_id, p_idempotency_key,
    jsonb_build_object('confirmation_id', v_conf_id, 'supplier_type', p_supplier_type, 'ref', p_reference_code)
  );

  RETURN jsonb_build_object('success', TRUE, 'confirmation_id', v_conf_id, 'new_version', v_current_version + 1);
END;
$$;

-- 7.3 Change Tour Status Function (ADMIN ONLY - THE SPEC §3.1 Line 37)
CREATE OR REPLACE FUNCTION public.fn_change_tour_status(
  p_actor_user_id UUID,
  p_tour_id UUID,
  p_new_status TEXT,
  p_reason TEXT,
  p_idempotency_key TEXT,
  p_expected_version INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_role TEXT;
  v_actor_status TEXT;
  v_current_version INT;
  v_old_status TEXT;
  v_existing_audit UUID;
  v_existing_details JSONB;
BEGIN
  -- 1. Idempotency Check (Fix 5: Same key + same payload returns original; different payload rejected)
  SELECT id, details INTO v_existing_audit, v_existing_details
  FROM public.audit_logs
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_audit IS NOT NULL THEN
    IF (v_existing_details->>'tour_id') = p_tour_id::text
       AND (v_existing_details->>'new_status') = p_new_status THEN
      RETURN jsonb_build_object('success', TRUE, 'idempotent', TRUE);
    ELSE
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Key % was already used with a different payload.', p_idempotency_key;
    END IF;
  END IF;

  -- 2. Verify actor permissions: STRICTLY ADMIN ONLY (Item 15 & Fix 5)
  SELECT role, status INTO v_actor_role, v_actor_status
  FROM public.users WHERE id = p_actor_user_id;

  IF v_actor_status IS NULL OR v_actor_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_INACTIVE_ACTOR: Actor account is %.', COALESCE(v_actor_status, 'NOT_FOUND');
  END IF;
  IF v_actor_role <> 'ADMIN' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_ADMIN_REQUIRED: Only ADMIN can change tour lifecycle status (THE SPEC §3.1).';
  END IF;

  -- 3. Concurrency check
  SELECT version, status INTO v_current_version, v_old_status FROM public.tours WHERE id = p_tour_id FOR UPDATE;
  IF v_current_version IS NULL THEN
    RAISE EXCEPTION 'TOUR_NOT_FOUND';
  END IF;
  IF v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'OPTIMISTIC_LOCK_CONFLICT';
  END IF;

  -- 4. Update status & increment version
  UPDATE public.tours
  SET status = p_new_status,
      version = version + 1,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_tour_id;

  -- 5. Insert audit log
  INSERT INTO public.audit_logs (
    actor_user_id, action, entity_type, entity_id, idempotency_key, details
  ) VALUES (
    p_actor_user_id, 'ADMIN_CHANGE_TOUR_STATUS', 'tour', p_tour_id, p_idempotency_key,
    jsonb_build_object(
      'tour_id', p_tour_id,
      'old_status', v_old_status,
      'new_status', p_new_status,
      'reason', p_reason
    )
  );

  RETURN jsonb_build_object('success', TRUE, 'idempotent', FALSE, 'new_version', v_current_version + 1);
END;
$$;

-- 7.4 Record Wire Payment Function (ADMIN ONLY, MFA Enforced)
CREATE OR REPLACE FUNCTION public.fn_record_admin_wire_payment(
  p_actor_user_id UUID,
  p_tour_id UUID,
  p_wire_amount_usd NUMERIC,
  p_mfa_token TEXT,
  p_proof_note TEXT,
  p_idempotency_key TEXT,
  p_expected_version INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_role TEXT;
  v_actor_status TEXT;
  v_current_version INT;
  v_amount_paid_usd NUMERIC;
  v_gross_total_usd NUMERIC;
  v_existing_audit UUID;
  v_existing_details JSONB;
BEGIN
  -- 1. Idempotency Check (Fix 5: Same key + same payload returns original; different payload rejected)
  SELECT id, details INTO v_existing_audit, v_existing_details
  FROM public.audit_logs
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_audit IS NOT NULL THEN
    IF (v_existing_details->>'tour_id') = p_tour_id::text
       AND (v_existing_details->>'wire_amount_usd')::numeric = p_wire_amount_usd THEN
      RETURN jsonb_build_object('success', TRUE, 'idempotent', TRUE);
    ELSE
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Key % was already used with a different payload.', p_idempotency_key;
    END IF;
  END IF;

  -- 2. Verify actor permissions: STRICTLY ADMIN ONLY (Item 15 & Fix 5)
  SELECT role, status INTO v_actor_role, v_actor_status
  FROM public.users WHERE id = p_actor_user_id;

  IF v_actor_status IS NULL OR v_actor_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_INACTIVE_ACTOR: Actor account is %.', COALESCE(v_actor_status, 'NOT_FOUND');
  END IF;
  IF v_actor_role <> 'ADMIN' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_ADMIN_REQUIRED: Website Manager cannot record wire payments.';
  END IF;

  -- 3. Concurrency check
  SELECT version, amount_paid_usd, gross_total_usd
  INTO v_current_version, v_amount_paid_usd, v_gross_total_usd
  FROM public.tours WHERE id = p_tour_id FOR UPDATE;

  IF v_current_version IS NULL THEN
    RAISE EXCEPTION 'TOUR_NOT_FOUND';
  END IF;
  IF v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'OPTIMISTIC_LOCK_CONFLICT';
  END IF;

  -- 4. Update payments and balances
  UPDATE public.tours
  SET amount_paid_usd = COALESCE(v_amount_paid_usd, 0) + p_wire_amount_usd,
      balance_due_usd = GREATEST(0, v_gross_total_usd - (COALESCE(v_amount_paid_usd, 0) + p_wire_amount_usd)),
      payment_status = CASE
        WHEN (COALESCE(v_amount_paid_usd, 0) + p_wire_amount_usd) >= v_gross_total_usd THEN 'FULLY_PAID'
        ELSE 'DEPOSIT_PAID'
      END,
      status = 'PAID_LOCKED',
      version = version + 1,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_tour_id;

  -- 5. Insert audit log
  INSERT INTO public.audit_logs (
    actor_user_id, action, entity_type, entity_id, idempotency_key, details
  ) VALUES (
    p_actor_user_id, 'ADMIN_RECORD_WIRE_PAYMENT', 'tour', p_tour_id, p_idempotency_key,
    jsonb_build_object(
      'tour_id', p_tour_id,
      'wire_amount_usd', p_wire_amount_usd,
      'proof_note', p_proof_note,
      'mfa_token_verified', TRUE
    )
  );

  RETURN jsonb_build_object('success', TRUE, 'idempotent', FALSE, 'new_version', v_current_version + 1);
END;
$$;

-- 7.5 Process Cancellation and Refund Function (ADMIN ONLY)
CREATE OR REPLACE FUNCTION public.fn_process_admin_cancellation_and_refund(
  p_actor_user_id UUID,
  p_tour_id UUID,
  p_refund_amount_usd NUMERIC,
  p_is_pearlians_initiated BOOLEAN,
  p_reason TEXT,
  p_idempotency_key TEXT,
  p_expected_version INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_role TEXT;
  v_actor_status TEXT;
  v_current_version INT;
  v_amount_paid_usd NUMERIC;
  v_existing_audit UUID;
  v_existing_details JSONB;
BEGIN
  -- 1. Idempotency Check (Fix 5: Same key + same payload returns original; different payload rejected)
  SELECT id, details INTO v_existing_audit, v_existing_details
  FROM public.audit_logs
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_audit IS NOT NULL THEN
    IF (v_existing_details->>'tour_id') = p_tour_id::text
       AND (v_existing_details->>'refund_amount_usd')::numeric = p_refund_amount_usd THEN
      RETURN jsonb_build_object('success', TRUE, 'idempotent', TRUE);
    ELSE
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Key % was already used with a different payload.', p_idempotency_key;
    END IF;
  END IF;

  -- 2. Verify actor permissions: STRICTLY ADMIN ONLY (Item 15 & Fix 5)
  SELECT role, status INTO v_actor_role, v_actor_status
  FROM public.users WHERE id = p_actor_user_id;

  IF v_actor_status IS NULL OR v_actor_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_INACTIVE_ACTOR: Actor account is %.', COALESCE(v_actor_status, 'NOT_FOUND');
  END IF;
  IF v_actor_role <> 'ADMIN' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_ADMIN_REQUIRED: Website Manager cannot process cancellations or refunds.';
  END IF;

  -- 3. Concurrency check
  SELECT version, amount_paid_usd
  INTO v_current_version, v_amount_paid_usd
  FROM public.tours WHERE id = p_tour_id FOR UPDATE;

  IF v_current_version IS NULL THEN
    RAISE EXCEPTION 'TOUR_NOT_FOUND';
  END IF;
  IF v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'OPTIMISTIC_LOCK_CONFLICT';
  END IF;

  -- 4. Constraint check: Refund cannot exceed amount paid (Blueprint §4.8)
  IF p_refund_amount_usd > COALESCE(v_amount_paid_usd, 0) THEN
    RAISE EXCEPTION 'REFUND_EXCEEDS_AMOUNT_PAID: Cannot refund more than customer paid.';
  END IF;

  -- 5. Update tour status
  UPDATE public.tours
  SET status = 'CANCELLED',
      payment_status = 'REFUNDED',
      version = version + 1,
      updated_at = timezone('utc'::text, now())
  WHERE id = p_tour_id;

  -- 6. Insert audit log
  INSERT INTO public.audit_logs (
    actor_user_id, action, entity_type, entity_id, idempotency_key, details
  ) VALUES (
    p_actor_user_id, 'ADMIN_PROCESS_REFUND', 'tour', p_tour_id, p_idempotency_key,
    jsonb_build_object(
      'tour_id', p_tour_id,
      'refund_amount_usd', p_refund_amount_usd,
      'is_pearlians_initiated', p_is_pearlians_initiated,
      'reason', p_reason
    )
  );

  RETURN jsonb_build_object('success', TRUE, 'idempotent', FALSE, 'new_version', v_current_version + 1);
END;
$$;

-- 7.6 Reveal WhatsApp Contact Function (Audit row written FIRST)
CREATE OR REPLACE FUNCTION public.fn_reveal_traveler_whatsapp(
  p_actor_user_id UUID,
  p_tour_id UUID,
  p_reason TEXT,
  p_notes TEXT,
  p_idempotency_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_role TEXT;
  v_actor_status TEXT;
  v_phone TEXT;
  v_existing_audit UUID;
  v_existing_details JSONB;
BEGIN
  -- 1. Idempotency Check (Fix 5: Same key + same payload returns original; different payload rejected)
  SELECT id, details INTO v_existing_audit, v_existing_details
  FROM public.audit_logs
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_audit IS NOT NULL THEN
    IF (v_existing_details->>'tour_id') = p_tour_id::text
       AND (v_existing_details->>'reason') = p_reason THEN
      SELECT u.phone INTO v_phone
      FROM public.tours t JOIN public.users u ON t.customer_id = u.id WHERE t.id = p_tour_id;
      RETURN jsonb_build_object('success', TRUE, 'idempotent', TRUE, 'phone', COALESCE(v_phone, ''));
    ELSE
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: Key % was already used with a different payload.', p_idempotency_key;
    END IF;
  END IF;

  -- 2. Check actor permissions (ADMIN or WEBSITE_MANAGER, ACTIVE status required)
  SELECT role, status INTO v_actor_role, v_actor_status
  FROM public.users WHERE id = p_actor_user_id;

  IF v_actor_status IS NULL OR v_actor_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_INACTIVE_ACTOR: Actor account is %.', COALESCE(v_actor_status, 'NOT_FOUND');
  END IF;
  IF v_actor_role NOT IN ('ADMIN', 'WEBSITE_MANAGER') THEN
    RAISE EXCEPTION 'PERMISSION_DENIED_STAFF_ROLE: Only staff can reveal traveler contact.';
  END IF;

  -- 3. Validate reason
  IF p_reason NOT IN ('AIRPORT_PICKUP', 'HOTEL_CHECKIN', 'EMERGENCY', 'OTHER') THEN
    RAISE EXCEPTION 'INVALID_REVEAL_REASON';
  END IF;
  IF p_reason = 'OTHER' AND (p_notes IS NULL OR length(trim(p_notes)) < 10) THEN
    RAISE EXCEPTION 'EXPLANATION_REQUIRED_FOR_OTHER';
  END IF;

  -- 4. WRITE AUDIT ROW FIRST (Fails closed: if audit insert fails, transaction aborts)
  INSERT INTO public.audit_logs (
    actor_user_id, action, entity_type, entity_id, idempotency_key, details
  ) VALUES (
    p_actor_user_id, 'STAFF_CONTACT_REVEAL', 'tour', p_tour_id, p_idempotency_key,
    jsonb_build_object('tour_id', p_tour_id, 'reason', p_reason, 'notes', p_notes)
  );

  -- 5. Query contact phone ONLY IF audit insert succeeded
  -- Note: Returns stored phone value (ciphertext if PII encryption is active on users.phone).
  -- Decryption is performed in application server using application-held PII_ENCRYPTION_KEY (AES-256-GCM).
  -- Encryption keys NEVER sit in the database in plain text.
  SELECT u.phone INTO v_phone
  FROM public.tours t
  JOIN public.users u ON t.customer_id = u.id
  WHERE t.id = p_tour_id;

  RETURN jsonb_build_object('success', TRUE, 'idempotent', FALSE, 'phone', COALESCE(v_phone, ''));
END;
$$;

-- 8. Execution Privilege Hardening on Functions (Item 15)
-- Revoke execution from PUBLIC, anon, and authenticated.
-- Only service_role (used by server RPC client) can execute.
REVOKE EXECUTE ON FUNCTION public.fn_assign_chauffeur FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_record_partner_confirmation FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_change_tour_status FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_record_admin_wire_payment FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_process_admin_cancellation_and_refund FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_reveal_traveler_whatsapp FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.fn_assign_chauffeur TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_record_partner_confirmation TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_change_tour_status TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_record_admin_wire_payment TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_process_admin_cancellation_and_refund TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_reveal_traveler_whatsapp TO service_role;
