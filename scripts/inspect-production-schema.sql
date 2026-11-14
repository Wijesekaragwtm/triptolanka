-- ==============================================================================
-- TRIPTOLANKA READ-ONLY PRODUCTION SCHEMA INVENTORY (Migrations 001 to 010)
-- Usage: Run in the Supabase Dashboard SQL Editor (Read-Only: SELECT only).
-- Performs ZERO writes, DDL, or mutations.
-- ==============================================================================

-- 1. Expected Tables from Migrations 001 through 010
WITH expected_tables(migration, table_name) AS (
  VALUES
    -- Migration 001 (Core Spec Tables)
    ('001', 'users'),
    ('001', 'destinations'),
    ('001', 'attractions'),
    ('001', 'hotels'),
    ('001', 'vehicles'),
    ('001', 'route_pricing_matrix'),
    ('001', 'seasonal_pricing_rules'),
    ('001', 'partner_blackout_dates'),
    ('001', 'tours'),
    ('001', 'tour_stops'),
    ('001', 'promo_codes'),
    ('001', 'reviews'),
    ('001', 'audit_logs'),
    -- Migration 002 (Blueprint Operational & Financial Tables)
    ('002', 'app_settings'),
    ('002', 'cancellation_policies'),
    ('002', 'cancellation_policy_tiers'),
    ('002', 'currency_settings'),
    ('002', 'fx_rates'),
    ('002', 'tax_rules'),
    ('002', 'split_payment_links'),
    ('002', 'payments'),
    ('002/007', 'processed_webhook_events'),
    ('002', 'refunds'),
    ('002', 'invoice_counters'),
    ('002', 'invoices'),
    ('002', 'partner_payout_batches'),
    ('002', 'partner_ledger_entries'),
    ('002', 'tips'),
    ('002', 'tour_credits'),
    ('002', 'referrals'),
    ('002', 'room_inventory'),
    ('002', 'inventory_holds'),
    ('002', 'change_requests'),
    ('002', 'train_rates'),
    ('002', 'railway_queue_items'),
    ('002', 'documents'),
    ('002', 'otp_codes'),
    ('002', 'notification_templates'),
    ('002', 'notifications'),
    ('002', 'sos_events'),
    ('002', 'curated_packages'),
    ('002', 'curated_package_stops'),
    ('002', 'content_posts'),
    ('002', 'contact_enquiries'),
    ('002', 'job_runs'),
    -- Migration 006 (V2 Marketplace Tables)
    ('006', 'influencers'),
    ('006', 'influencer_clicks'),
    ('006', 'influencer_attributions'),
    ('006', 'influencer_commissions'),
    ('006', 'influencer_payouts'),
    ('006', 'hotel_room_types'),
    ('006', 'hotel_meal_rates'),
    ('006', 'vehicle_route_prices'),
    ('006', 'driver_home_bases'),
    ('006', 'booking_line_snapshots'),
    -- Migration 008 (Webhook & Auth Hardening Tables)
    ('008', 'auth_lockouts'),
    ('008', 'payment_mismatch_alerts'),
    -- Migration 009 (Bootstrap & Serverless Rate Limit Tables)
    ('009', 'admin_bootstrap_otps'),
    ('009', 'serverless_rate_limits'),
    -- Migration 010 (Single-Use Guest Checkout Claims Table)
    ('010', 'guest_checkout_claims')
)
SELECT
  et.migration,
  et.table_name,
  CASE WHEN ist.table_name IS NOT NULL THEN 'PRESENT' ELSE 'MISSING' END AS status,
  COALESCE(pc.relrowsecurity, false) AS rls_enabled
FROM expected_tables et
LEFT JOIN information_schema.tables ist
  ON ist.table_schema = 'public' AND ist.table_name = et.table_name
LEFT JOIN pg_class pc
  ON pc.relname = et.table_name
  AND pc.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
ORDER BY et.migration, et.table_name;

-- 2. Expected Views from Migrations 003 and 005
WITH expected_views(migration, view_name) AS (
  VALUES
    ('003', 'tour_days'),
    ('003/005', 'hotel_partner_arrivals'),
    ('003/005', 'vehicle_partner_assignments')
)
SELECT
  ev.migration,
  ev.view_name,
  CASE WHEN isv.table_name IS NOT NULL THEN 'PRESENT' ELSE 'MISSING' END AS status
FROM expected_views ev
LEFT JOIN information_schema.views isv
  ON isv.table_schema = 'public' AND isv.table_name = ev.view_name
ORDER BY ev.migration, ev.view_name;

-- 3. Expected Columns Added in Migrations 006, 008, and 009
WITH expected_columns(migration, table_name, column_name) AS (
  VALUES
    ('006', 'attractions', 'options_model'),
    ('008', 'users', 'mfa_enabled'),
    ('008', 'users', 'totp_secret_encrypted'),
    ('008', 'users', 'recovery_codes_hash'),
    ('009', 'users', 'session_version'),
    ('009', 'users', 'mfa_enrollment_token_hash'),
    ('009', 'users', 'mfa_enrollment_token_expires_at'),
    ('009', 'payment_mismatch_alerts', 'resolution_action'),
    ('009', 'payment_mismatch_alerts', 'resolution_reason'),
    ('009', 'payment_mismatch_alerts', 'resolved_by'),
    ('009', 'payment_mismatch_alerts', 'resolved_at')
)
SELECT
  ec.migration,
  ec.table_name,
  ec.column_name,
  CASE WHEN isc.column_name IS NOT NULL THEN 'PRESENT' ELSE 'MISSING' END AS status,
  isc.data_type
FROM expected_columns ec
LEFT JOIN information_schema.columns isc
  ON isc.table_schema = 'public'
  AND isc.table_name = ec.table_name
  AND isc.column_name = ec.column_name
ORDER BY ec.migration, ec.table_name, ec.column_name;

-- 4. Expected Functions / RPCs from Migrations 003, 004, 005, 008, 009, 010
WITH expected_functions(migration, routine_name) AS (
  VALUES
    ('003', 'trg_audit_logs_append_only'),
    ('003', 'trg_tour_stops_post_payment_lock'),
    ('003', 'trg_validate_tour_state_transition'),
    ('003', 'trg_check_refund_amount'),
    ('003', 'get_next_invoice_number'),
    ('004', 'auth_uid'),
    ('004', 'auth_role'),
    ('004', 'is_admin'),
    ('004', 'is_website_manager'),
    ('005', 'trg_users_prevent_privilege_escalation'),
    ('008/009', 'confirm_payhere_webhook_tx'),
    ('009', 'check_and_increment_rate_limit'),
    ('009', 'cleanup_expired_rate_limits'),
    ('009', 'claim_admin_bootstrap_tx'),
    ('010', 'trg_users_protect_sensitive_columns'),
    ('010', 'claim_guest_checkout_token_tx')
)
SELECT
  ef.migration,
  ef.routine_name,
  CASE WHEN isr.routine_name IS NOT NULL THEN 'PRESENT' ELSE 'MISSING' END AS status
FROM expected_functions ef
LEFT JOIN information_schema.routines isr
  ON isr.routine_schema = 'public' AND isr.routine_name = ef.routine_name
ORDER BY ef.migration, ef.routine_name;

-- 5. Expected Triggers from Migrations 003, 005, 010
WITH expected_triggers(migration, event_object_table, trigger_name) AS (
  VALUES
    ('003', 'audit_logs', 'audit_logs_immutable'),
    ('003', 'tour_stops', 'tour_stops_lock_check'),
    ('003', 'tours', 'tour_state_transition_check'),
    ('003', 'refunds', 'check_refund_cap'),
    ('005', 'users', 'users_prevent_privilege_escalation'),
    ('010', 'users', 'users_protect_sensitive_columns')
)
SELECT
  et.migration,
  et.event_object_table,
  et.trigger_name,
  CASE WHEN COUNT(ist.trigger_name) > 0 THEN 'PRESENT' ELSE 'MISSING' END AS status
FROM expected_triggers et
LEFT JOIN information_schema.triggers ist
  ON ist.event_object_schema = 'public'
  AND ist.event_object_table = et.event_object_table
  AND ist.trigger_name = et.trigger_name
GROUP BY et.migration, et.event_object_table, et.trigger_name
ORDER BY et.migration, et.event_object_table, et.trigger_name;

-- 6. RLS Policies Currently Active in public Schema
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 7. Column Privileges on public.users (Checks Migration 010 REVOKE / GRANT state)
SELECT
  grantee,
  column_name,
  privilege_type,
  is_grantable
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND table_name = 'users'
  AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
ORDER BY grantee, privilege_type, column_name;

-- 8. Migration Ledger & Supabase CLI Migration History (if present)
SELECT
  'public.schema_migrations_ledger' AS ledger_table,
  CASE WHEN EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'schema_migrations_ledger'
  ) THEN 'PRESENT' ELSE 'NOT_CREATED_YET' END AS status
UNION ALL
SELECT
  'supabase_migrations.schema_migrations' AS ledger_table,
  CASE WHEN EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'supabase_migrations' AND table_name = 'schema_migrations'
  ) THEN 'PRESENT' ELSE 'NOT_CREATED_YET' END AS status;
