-- ==============================================================================
-- PEARLIANS DMC ERP: VIEWS, TRIGGERS & PROCEDURES
-- Migration: 003_triggers_views_procedures.sql
-- ==============================================================================

-- 1. VIEW: tour_days (derived from tour_stops per night per stop, Blueprint §2.8)
CREATE OR REPLACE VIEW tour_days AS
SELECT
  ts.id AS tour_stop_id,
  ts.tour_id,
  ts.destination_id,
  ts.hotel_id,
  ts.room_type_id,
  ts.room_qty,
  ts.meal_plan,
  ts.check_in_date,
  ts.check_out_date,
  ts.calculated_days,
  t.booking_ref,
  t.status AS tour_status,
  t.start_date AS tour_start_date,
  t.end_date AS tour_end_date
FROM tour_stops ts
JOIN tours t ON ts.tour_id = t.id;

-- 2. VIEW: hotel_partner_arrivals (Masked Projection for HOTEL_OWNER per RBAC-11)
-- Exposes ONLY: Booking Ref, Lead Guest First Name, Passenger Headcount, Check-in/out,
-- ETA, Room Type & Qty, Bedding, Meal Plan, Dietary/Allergy flags, Special Occasion, Driver Quarters
-- Strips server-side: Email, billing addresses, passport numbers, total prices.
CREATE OR REPLACE VIEW hotel_partner_arrivals AS
SELECT
  ts.id AS tour_stop_id,
  ts.hotel_id,
  h.owner_user_id AS hotel_owner_id,
  t.booking_ref,
  split_part(u.full_name, ' ', 1) AS lead_guest_first_name,
  t.adults,
  t.children,
  t.infants,
  ts.check_in_date,
  ts.check_out_date,
  t.arrival_time AS eta,
  ts.room_type_id,
  ts.room_qty,
  t.bedding_pref,
  ts.meal_plan,
  t.dietary_flags,
  t.special_occasion,
  h.provides_driver_quarters,
  ts.hotel_confirmation_status
FROM tour_stops ts
JOIN hotels h ON ts.hotel_id = h.id
JOIN tours t ON ts.tour_id = t.id
JOIN users u ON t.customer_id = u.id;

-- 3. VIEW: vehicle_partner_assignments (Masked Projection for VEHICLE_OWNER per RBAC-14)
-- Exposes ONLY: Booking Ref, Guest First Name, WhatsApp (only when tour active),
-- Airport Pickup/Dropoff Dates & Times, Flight Nos, Paging Board Name, Passenger & Bag counts,
-- Child Seat needs, Day-by-Day Route.
-- Strips: Email, billing address, total price, passport numbers.
CREATE OR REPLACE VIEW vehicle_partner_assignments AS
SELECT
  ts.id AS tour_stop_id,
  v.id AS vehicle_id,
  v.owner_user_id AS vehicle_owner_id,
  t.booking_ref,
  split_part(u.full_name, ' ', 1) AS guest_first_name,
  CASE
    WHEN CURRENT_DATE >= t.start_date AND CURRENT_DATE <= t.end_date THEN u.phone
    ELSE NULL
  END AS guest_whatsapp,
  t.start_date,
  t.end_date,
  t.pickup_mode,
  t.pickup_address,
  t.arrival_flight_no,
  t.arrival_time,
  t.departure_flight_no,
  t.departure_time,
  t.paging_board_name,
  t.adults,
  t.children,
  t.infants,
  t.large_suitcases,
  t.cabin_bags,
  t.oversized_gear,
  CASE WHEN t.infants > 0 THEN TRUE ELSE FALSE END AS child_seat_required,
  ts.stop_index,
  d.name AS destination_name,
  ts.calculated_days,
  ts.vehicle_dispatch_status
FROM tour_stops ts
JOIN destinations d ON ts.destination_id = d.id
JOIN tours t ON ts.tour_id = t.id
JOIN users u ON t.customer_id = u.id
LEFT JOIN vehicles v ON ts.assigned_vehicle_ids @> to_jsonb(v.id::text);

-- 4. TRIGGER: audit_logs Append-Only (Blueprint §2.8 DB-13, OPS-09)
-- Strictly rejects UPDATE and DELETE queries on audit_logs.
CREATE OR REPLACE FUNCTION trg_audit_logs_append_only()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'SECURITY VIOLATION (DB-13): audit_logs table is append-only. UPDATE and DELETE are prohibited.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_logs_immutable ON audit_logs;
CREATE TRIGGER audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION trg_audit_logs_append_only();

-- 5. TRIGGER: Lock PAID_LOCKED Tours (Spec §3.1.3, RBAC-08, Blueprint §4.1)
-- Blocks customer updates to stops, dates, hotels, vehicles once status is PAID_LOCKED or later.
CREATE OR REPLACE FUNCTION trg_tour_stops_post_payment_lock()
RETURNS TRIGGER AS $$
DECLARE
  v_tour_status tour_status;
BEGIN
  SELECT status INTO v_tour_status FROM tours WHERE id = OLD.tour_id;
  
  IF v_tour_status IN ('PAID_LOCKED', 'IN_PROGRESS', 'COMPLETED') THEN
    IF (OLD.destination_id <> NEW.destination_id OR
        OLD.calculated_days <> NEW.calculated_days OR
        OLD.check_in_date <> NEW.check_in_date OR
        OLD.check_out_date <> NEW.check_out_date OR
        OLD.hotel_id IS DISTINCT FROM NEW.hotel_id OR
        OLD.room_type_id IS DISTINCT FROM NEW.room_type_id OR
        OLD.vehicle_type IS DISTINCT FROM NEW.vehicle_type) THEN
      RAISE EXCEPTION 'TOUR_MUTATION_LOCKED (RBAC-08): Cannot modify itinerary parameters on a PAID_LOCKED tour. An approved Change Request is required.';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tour_stops_lock_check ON tour_stops;
CREATE TRIGGER tour_stops_lock_check
BEFORE UPDATE ON tour_stops
FOR EACH ROW
EXECUTE FUNCTION trg_tour_stops_post_payment_lock();

-- 6. FUNCTION & TRIGGER: Controlled Tour State Transitions (Blueprint §4.1)
-- Legal transitions:
-- DRAFT -> PAID_LOCKED
-- PAID_LOCKED -> IN_PROGRESS
-- IN_PROGRESS -> COMPLETED
-- DRAFT, PAID_LOCKED -> CANCELLED
-- IN_PROGRESS -> CANCELLED
CREATE OR REPLACE FUNCTION trg_validate_tour_state_transition()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'DRAFT' AND NEW.status IN ('PAID_LOCKED', 'CANCELLED') THEN
    RETURN NEW;
  ELSIF OLD.status = 'PAID_LOCKED' AND NEW.status IN ('IN_PROGRESS', 'CANCELLED') THEN
    RETURN NEW;
  ELSIF OLD.status = 'IN_PROGRESS' AND NEW.status IN ('COMPLETED', 'CANCELLED') THEN
    RETURN NEW;
  ELSE
    RAISE EXCEPTION 'ILLEGAL_STATE_TRANSITION (SYS-01/Blueprint 4.1): Cannot transition tour status from % to %', OLD.status, NEW.status;
  END IF;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tour_state_transition_check ON tours;
CREATE TRIGGER tour_state_transition_check
BEFORE UPDATE OF status ON tours
FOR EACH ROW
EXECUTE FUNCTION trg_validate_tour_state_transition();

-- 7. FUNCTION & TRIGGER: Refund Never Exceeds Paid (Blueprint §4.8)
CREATE OR REPLACE FUNCTION trg_check_refund_amount()
RETURNS TRIGGER AS $$
DECLARE
  v_paid_usd NUMERIC(10,2);
  v_already_refunded_usd NUMERIC(10,2);
BEGIN
  SELECT amount_paid_usd INTO v_paid_usd FROM tours WHERE id = NEW.tour_id;
  
  SELECT COALESCE(SUM(usd_amount), 0.00) INTO v_already_refunded_usd
  FROM refunds
  WHERE tour_id = NEW.tour_id AND status IN ('APPROVED', 'SUBMITTED', 'SETTLED') AND id <> NEW.id;

  IF (v_already_refunded_usd + NEW.usd_amount) > v_paid_usd THEN
    RAISE EXCEPTION 'REFUND_EXCEEDS_PAID: Total refunded amount (% + %) cannot exceed total paid (%).',
      v_already_refunded_usd, NEW.usd_amount, v_paid_usd;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS check_refund_cap ON refunds;
CREATE TRIGGER check_refund_cap
BEFORE INSERT OR UPDATE ON refunds
FOR EACH ROW
EXECUTE FUNCTION trg_check_refund_amount();

-- 8. FUNCTION: Gap-Free Sequential Invoice Numbering (Blueprint §4.6)
CREATE OR REPLACE FUNCTION get_next_invoice_number(p_series VARCHAR(10))
RETURNS TEXT AS $$
DECLARE
  v_val INT;
  v_year TEXT;
  v_res TEXT;
BEGIN
  v_year := to_char(CURRENT_DATE, 'YYYY');
  
  -- Lock row to ensure strictly sequential, gap-free counter
  INSERT INTO invoice_counters (series, current_val, updated_at)
  VALUES (p_series, 1, NOW())
  ON CONFLICT (series) DO UPDATE
    SET current_val = invoice_counters.current_val + 1,
        updated_at = NOW()
  RETURNING current_val INTO v_val;

  v_res := p_series || '-' || v_year || '-' || lpad(v_val::text, 6, '0');
  RETURN v_res;
END;
$$ LANGUAGE plpgsql;

