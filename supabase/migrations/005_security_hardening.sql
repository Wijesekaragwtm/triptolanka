-- ==============================================================================
-- PEARLIANS DMC ERP: PRODUCTION SECURITY & PERFORMANCE HARDENING
-- Migration: 005_security_hardening.sql
-- Fixes: SEC-08 (Privilege Escalation), SEC-09 (Partner View Scoping), PERF-03 (Indexes)
-- ==============================================================================

-- 1. SEC-08: Prevent non-ADMIN users from escalating their own role, status, or partner links
CREATE OR REPLACE FUNCTION trg_users_prevent_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT is_admin() THEN
    IF (OLD.role IS DISTINCT FROM NEW.role OR
        OLD.status IS DISTINCT FROM NEW.status OR
        OLD.linked_hotel_id IS DISTINCT FROM NEW.linked_hotel_id OR
        OLD.linked_vehicle_id IS DISTINCT FROM NEW.linked_vehicle_id) THEN
      RAISE EXCEPTION 'PRIVILEGE_ESCALATION_BLOCKED (RBAC-03): Only ADMIN may modify user role, status, or partner asset links.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_prevent_privilege_escalation ON users;
CREATE TRIGGER users_prevent_privilege_escalation
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION trg_users_prevent_privilege_escalation();

-- 2. SEC-08: Prevent actor_user_id spoofing on audit_logs INSERT
DROP POLICY IF EXISTS audit_logs_insert_all ON audit_logs;
CREATE POLICY audit_logs_insert_scoped ON audit_logs
FOR INSERT WITH CHECK (
  actor_user_id IS NULL OR actor_user_id = auth_uid() OR is_admin()
);

-- 3. SEC-09: Scope Partner Masked Views by owner_user_id = auth_uid() (RBAC-11, RBAC-14)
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
JOIN users u ON t.customer_id = u.id
WHERE h.owner_user_id = auth_uid() OR is_website_manager();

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
LEFT JOIN vehicles v ON ts.assigned_vehicle_ids @> to_jsonb(v.id::text)
WHERE v.owner_user_id = auth_uid() OR is_website_manager();

-- 4. PERF-03: Composite operational indexes for high-traffic queries
CREATE INDEX IF NOT EXISTS idx_tours_dates ON tours(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_tour_stops_checkin ON tour_stops(check_in_date);
CREATE INDEX IF NOT EXISTS idx_inv_holds_status_expires ON inventory_holds(status, expires_at);

