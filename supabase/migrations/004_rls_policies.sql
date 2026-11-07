-- ==============================================================================
-- PEARLIANS DMC ERP: ROW-LEVEL SECURITY (RLS) POLICIES
-- Migration: 004_rls_policies.sql
-- ==============================================================================

-- 1. Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE attractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE route_pricing_matrix ENABLE ROW LEVEL SECURITY;
ALTER TABLE seasonal_pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_blackout_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE tour_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE cancellation_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE cancellation_policy_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE currency_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE fx_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE split_payment_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE processed_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_payout_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE tour_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE train_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE railway_queue_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE sos_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE curated_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE curated_package_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_runs ENABLE ROW LEVEL SECURITY;

-- 2. Helper functions for Auth & Role checks
CREATE OR REPLACE FUNCTION auth_uid() RETURNS UUID AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION auth_role() RETURNS TEXT AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.role', true), '')::TEXT;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
  SELECT auth_role() = 'ADMIN';
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION is_website_manager() RETURNS BOOLEAN AS $$
  SELECT auth_role() IN ('ADMIN', 'WEBSITE_MANAGER');
$$ LANGUAGE sql STABLE;

-- 3. Public Read Catalogs
CREATE POLICY public_read_destinations ON destinations FOR SELECT USING (is_active = TRUE OR is_website_manager());
CREATE POLICY staff_crud_destinations ON destinations FOR ALL USING (is_website_manager());

CREATE POLICY public_read_attractions ON attractions FOR SELECT USING (TRUE);
CREATE POLICY staff_crud_attractions ON attractions FOR ALL USING (is_website_manager());

CREATE POLICY public_read_hotels ON hotels FOR SELECT USING (TRUE);
CREATE POLICY staff_crud_hotels ON hotels FOR ALL USING (is_website_manager());

CREATE POLICY public_read_vehicles ON vehicles FOR SELECT USING (is_active = TRUE OR is_website_manager());
CREATE POLICY staff_crud_vehicles ON vehicles FOR ALL USING (is_website_manager());

CREATE POLICY public_read_packages ON curated_packages FOR SELECT USING (is_published = TRUE OR is_website_manager());
CREATE POLICY staff_crud_packages ON curated_packages FOR ALL USING (is_website_manager());

CREATE POLICY public_read_package_stops ON curated_package_stops FOR SELECT USING (TRUE);
CREATE POLICY staff_crud_package_stops ON curated_package_stops FOR ALL USING (is_website_manager());

CREATE POLICY public_read_content ON content_posts FOR SELECT USING (is_published = TRUE OR is_website_manager());
CREATE POLICY staff_crud_content ON content_posts FOR ALL USING (is_website_manager());

CREATE POLICY public_read_currencies ON currency_settings FOR SELECT USING (enabled_display = TRUE OR is_website_manager());
CREATE POLICY public_read_cancellation ON cancellation_policies FOR SELECT USING (status = 'ACTIVE' OR is_website_manager());
CREATE POLICY public_read_cancellation_tiers ON cancellation_policy_tiers FOR SELECT USING (TRUE);
CREATE POLICY public_read_tax_rules ON tax_rules FOR SELECT USING (TRUE);

-- 4. Users Table Self-Scope & Admin Scope (RBAC-01, RBAC-03, RBAC-09, Hotfix-3 Item 4)
CREATE POLICY users_read_own ON users FOR SELECT USING (id = auth_uid() OR is_admin());
CREATE POLICY users_update_own ON users FOR UPDATE
  USING (id = auth_uid() OR is_admin())
  WITH CHECK (id = auth_uid() OR is_admin());
CREATE POLICY users_admin_all ON users FOR ALL USING (is_admin());

-- Prevent non-admin users from updating security-sensitive columns on public.users (Hotfix-3 Item 4)
REVOKE UPDATE (role, status, linked_hotel_id, linked_vehicle_id) ON public.users FROM PUBLIC, anon, authenticated;
GRANT UPDATE (full_name, phone, whatsapp, country, preferred_currency, preferred_language, passport_or_nic_encrypted, updated_at) ON public.users TO authenticated;
GRANT ALL ON public.users TO service_role;

-- 5. Tours Table (RBAC-07, RBAC-09)
CREATE POLICY tours_customer_read ON tours FOR SELECT USING (customer_id = auth_uid() OR is_website_manager());
CREATE POLICY tours_customer_insert ON tours FOR INSERT WITH CHECK (customer_id = auth_uid());
CREATE POLICY tours_customer_update ON tours FOR UPDATE USING (
  (customer_id = auth_uid() AND status = 'DRAFT') OR is_admin()
);
CREATE POLICY tours_admin_all ON tours FOR ALL USING (is_admin());

-- 6. Tour Stops Table
CREATE POLICY tour_stops_customer_read ON tour_stops FOR SELECT USING (
  EXISTS (SELECT 1 FROM tours WHERE tours.id = tour_stops.tour_id AND tours.customer_id = auth_uid())
  OR is_website_manager()
);
CREATE POLICY tour_stops_customer_crud ON tour_stops FOR ALL USING (
  EXISTS (SELECT 1 FROM tours WHERE tours.id = tour_stops.tour_id AND tours.customer_id = auth_uid() AND tours.status = 'DRAFT')
  OR is_admin()
);

-- 7. Documents Vault RLS (FLOW-14, Section 5.4)
CREATE POLICY documents_owner_all ON documents FOR ALL USING (
  owner_user_id = auth_uid() OR is_admin()
);

-- 8. Audit Logs Table (Append-only, Admin read)
CREATE POLICY audit_logs_insert_all ON audit_logs FOR INSERT WITH CHECK (TRUE);
CREATE POLICY audit_logs_read_admin ON audit_logs FOR SELECT USING (is_admin());

-- 9. Finance & Payouts (Admin exclusive: RBAC-04, RBAC-06)
CREATE POLICY admin_exclusive_payments ON payments FOR ALL USING (is_admin());
CREATE POLICY admin_exclusive_refunds ON refunds FOR ALL USING (is_admin());
CREATE POLICY admin_exclusive_ledger ON partner_ledger_entries FOR SELECT USING (
  is_admin() OR partner_user_id = auth_uid()
);
CREATE POLICY admin_exclusive_batches ON partner_payout_batches FOR ALL USING (is_admin());
CREATE POLICY admin_exclusive_pricing_matrix ON route_pricing_matrix FOR ALL USING (is_website_manager());
CREATE POLICY admin_exclusive_settings ON app_settings FOR ALL USING (is_admin());

-- 10. Partner Room Inventory & Blackouts (RBAC-12, RBAC-15)
CREATE POLICY hotel_partner_room_inventory ON room_inventory FOR ALL USING (
  is_website_manager() OR
  EXISTS (SELECT 1 FROM hotels WHERE hotels.id = room_inventory.hotel_id AND hotels.owner_user_id = auth_uid())
);

CREATE POLICY partner_blackouts_all ON partner_blackout_dates FOR ALL USING (
  is_website_manager() OR
  (entity_type = 'HOTEL' AND EXISTS (SELECT 1 FROM hotels WHERE hotels.id = partner_blackout_dates.entity_id AND hotels.owner_user_id = auth_uid())) OR
  (entity_type = 'VEHICLE' AND EXISTS (SELECT 1 FROM vehicles WHERE vehicles.id = partner_blackout_dates.entity_id AND vehicles.owner_user_id = auth_uid()))
);

