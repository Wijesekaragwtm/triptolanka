-- ==============================================================================
-- PEARLIANS DMC ERP: BLUEPRINT §4.5 OPERATIONAL & FINANCIAL TABLES
-- Migration: 002_blueprint_tables.sql
-- ==============================================================================

-- 1. App Settings
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 2. Cancellation Policies & Tiers (Section 4.3)
DO $$ BEGIN
  CREATE TYPE policy_status AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS cancellation_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  version INT NOT NULL,
  status policy_status DEFAULT 'DRAFT' NOT NULL,
  is_default BOOLEAN DEFAULT FALSE NOT NULL,
  effective_from TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS cancellation_policy_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES cancellation_policies(id) ON DELETE CASCADE,
  min_days_before INT NOT NULL CHECK (min_days_before >= 0),
  refund_percent NUMERIC(5,2) NOT NULL CHECK (refund_percent >= 0 AND refund_percent <= 100),
  label TEXT NOT NULL,
  CONSTRAINT uq_policy_tier_days UNIQUE (policy_id, min_days_before)
);
CREATE INDEX IF NOT EXISTS idx_cancellation_tiers_policy ON cancellation_policy_tiers(policy_id);

-- 3. Multi-currency & FX Rates (Section 4.4)
CREATE TABLE IF NOT EXISTS currency_settings (
  code VARCHAR(3) PRIMARY KEY,
  symbol VARCHAR(10) NOT NULL,
  decimals INT DEFAULT 2 NOT NULL,
  enabled_display BOOLEAN DEFAULT TRUE NOT NULL,
  margin_percent NUMERIC(5,2) DEFAULT 0.00 NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS fx_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_code VARCHAR(3) NOT NULL REFERENCES currency_settings(code),
  rate NUMERIC(14,6) NOT NULL CHECK (rate > 0),
  source TEXT DEFAULT 'system' NOT NULL,
  fetched_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fx_rates_quote_date ON fx_rates(quote_code, fetched_at DESC);

-- 4. Tax Rules (Section 4.6)
CREATE TABLE IF NOT EXISTS tax_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  rate_percent NUMERIC(5,2) NOT NULL CHECK (rate_percent >= 0),
  applies_to TEXT NOT NULL,
  inclusive BOOLEAN DEFAULT FALSE NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 5. Split Payment Links (Section 4.2)
DO $$ BEGIN
  CREATE TYPE split_status AS ENUM ('OPEN', 'PAID', 'EXPIRED', 'REFUNDED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS split_payment_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  index INT NOT NULL,
  amount_usd NUMERIC(10,2) NOT NULL CHECK (amount_usd > 0),
  token_hash TEXT UNIQUE NOT NULL,
  status split_status DEFAULT 'OPEN' NOT NULL,
  payer_name TEXT,
  payer_email TEXT,
  payment_id UUID,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_split_links_tour ON split_payment_links(tour_id);

-- 6. Payments (Section 4.8)
DO $$ BEGIN
  CREATE TYPE payment_purpose AS ENUM ('DEPOSIT', 'BALANCE', 'FULL', 'SPLIT_SHARE', 'TIP');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE payment_tx_status AS ENUM (
    'PENDING',
    'REQUIRES_ACTION',
    'CAPTURED',
    'FAILED',
    'CANCELLED',
    'REFUNDED',
    'PARTIALLY_REFUNDED',
    'DISPUTED',
    'PENDING_VERIFICATION'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE RESTRICT,
  split_link_id UUID REFERENCES split_payment_links(id),
  gateway payment_gateway NOT NULL,
  gateway_ref TEXT,
  purpose payment_purpose DEFAULT 'DEPOSIT' NOT NULL,
  status payment_tx_status DEFAULT 'PENDING' NOT NULL,
  usd_amount NUMERIC(10,2) NOT NULL CHECK (usd_amount >= 0),
  charge_currency VARCHAR(3) DEFAULT 'USD' NOT NULL,
  charge_amount NUMERIC(12,2) NOT NULL CHECK (charge_amount >= 0),
  fx_rate_id UUID REFERENCES fx_rates(id),
  idempotency_key TEXT UNIQUE NOT NULL,
  failure_code TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payments_tour ON payments(tour_id);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_ref ON payments(gateway_ref);

-- 7. Webhook Processing (OPS-01)
CREATE TABLE IF NOT EXISTS processed_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  received_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  processed_at TIMESTAMPTZ,
  status TEXT DEFAULT 'SUCCESS' NOT NULL,
  CONSTRAINT uq_webhook_provider_event UNIQUE (provider, event_id)
);
CREATE INDEX IF NOT EXISTS idx_webhook_provider_event ON processed_webhook_events(provider, event_id);

-- 8. Refunds (Section 4.3, 4.8)
DO $$ BEGIN
  CREATE TYPE refund_status AS ENUM (
    'REQUESTED',
    'APPROVED',
    'SUBMITTED',
    'SETTLED',
    'FAILED',
    'REFUND_PENDING_MANUAL'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE RESTRICT,
  usd_amount NUMERIC(10,2) NOT NULL CHECK (usd_amount > 0),
  charge_amount NUMERIC(12,2) NOT NULL CHECK (charge_amount > 0),
  reason_code TEXT NOT NULL,
  tier_applied TEXT,
  manual_adjustment_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  adjustment_reason TEXT,
  status refund_status DEFAULT 'REQUESTED' NOT NULL,
  approved_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_refunds_tour ON refunds(tour_id);
CREATE INDEX IF NOT EXISTS idx_refunds_payment ON refunds(payment_id);

-- 9. Invoices & Counters (Section 4.6, OPS-13)
CREATE TABLE IF NOT EXISTS invoice_counters (
  series VARCHAR(10) PRIMARY KEY, -- 'PF', 'RC', 'INV', 'CN'
  current_val INT DEFAULT 0 NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE RESTRICT,
  payment_id UUID REFERENCES payments(id),
  invoice_number TEXT UNIQUE NOT NULL,
  series VARCHAR(10) NOT NULL,
  kind TEXT NOT NULL, -- 'PRO_FORMA', 'RECEIPT', 'TAX_INVOICE', 'CREDIT_NOTE'
  gross_usd NUMERIC(10,2) NOT NULL,
  tax_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  net_usd NUMERIC(10,2) NOT NULL,
  charge_currency VARCHAR(3) NOT NULL,
  charge_amount NUMERIC(12,2) NOT NULL,
  pdf_storage_path TEXT,
  issued_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invoices_tour ON invoices(tour_id);
CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);

-- 10. Partner Payouts, Batches & Tips (Section 4.8)
DO $$ BEGIN
  CREATE TYPE ledger_type AS ENUM (
    'PAYOUT_ACCRUAL',
    'TIP',
    'ADJUSTMENT',
    'CLAWBACK',
    'PAYOUT_PAID'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS partner_payout_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period VARCHAR(30) NOT NULL,
  total_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  status VARCHAR(20) DEFAULT 'OPEN' NOT NULL,
  paid_at TIMESTAMPTZ,
  reference TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS partner_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  entity_type entity_type NOT NULL,
  entity_id UUID NOT NULL,
  tour_id UUID REFERENCES tours(id) ON DELETE SET NULL,
  type ledger_type NOT NULL,
  usd_amount NUMERIC(10,2) NOT NULL,
  status VARCHAR(20) DEFAULT 'PENDING' NOT NULL,
  eligible_on DATE NOT NULL,
  batch_id UUID REFERENCES partner_payout_batches(id),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_partner_ledger_user ON partner_ledger_entries(partner_user_id);
CREATE INDEX IF NOT EXISTS idx_partner_ledger_tour ON partner_ledger_entries(tour_id);

CREATE TABLE IF NOT EXISTS tips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT,
  payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  usd_amount NUMERIC(10,2) NOT NULL CHECK (usd_amount > 0),
  status VARCHAR(20) DEFAULT 'CAPTURED' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 11. Tour Credits & Referrals (Section 4.7)
CREATE TABLE IF NOT EXISTS tour_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  usd_amount NUMERIC(10,2) NOT NULL CHECK (usd_amount > 0),
  remaining_usd NUMERIC(10,2) NOT NULL CHECK (remaining_usd >= 0),
  source VARCHAR(30) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) DEFAULT 'ACTIVE' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tour_credits_user ON tour_credits(user_id);
CREATE INDEX IF NOT EXISTS idx_tour_credits_code ON tour_credits(code);

CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  promo_code_id UUID REFERENCES promo_codes(id),
  status VARCHAR(20) DEFAULT 'PENDING' NOT NULL,
  qualified_tour_id UUID REFERENCES tours(id),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_user_id);

-- 12. Room Inventory & Inventory Holds (Section 4.1)
CREATE TABLE IF NOT EXISTS room_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  room_type_id TEXT NOT NULL,
  date DATE NOT NULL,
  total_allotment INT NOT NULL CHECK (total_allotment >= 0),
  blocked BOOLEAN DEFAULT FALSE NOT NULL,
  booked INT DEFAULT 0 NOT NULL CHECK (booked >= 0),
  held INT DEFAULT 0 NOT NULL CHECK (held >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_room_inventory_hotel_type_date UNIQUE (hotel_id, room_type_id, date),
  CONSTRAINT chk_room_inventory_allotment CHECK (booked + held <= total_allotment)
);
CREATE INDEX IF NOT EXISTS idx_room_inv_hotel_date ON room_inventory(hotel_id, date);

DO $$ BEGIN
  CREATE TYPE hold_status AS ENUM ('ACTIVE', 'EXPIRED', 'CONVERTED', 'RELEASED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS inventory_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  entity_type entity_type NOT NULL,
  entity_id UUID NOT NULL,
  room_type_id TEXT,
  hold_date DATE NOT NULL,
  quantity INT DEFAULT 1 NOT NULL CHECK (quantity > 0),
  status hold_status DEFAULT 'ACTIVE' NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inv_holds_tour ON inventory_holds(tour_id);
CREATE INDEX IF NOT EXISTS idx_inv_holds_entity_date ON inventory_holds(entity_type, entity_id, hold_date);

-- 13. Change Requests (Section 4.1)
DO $$ BEGIN
  CREATE TYPE change_request_type AS ENUM (
    'DATE_CHANGE',
    'STOP_CHANGE',
    'HOTEL_CHANGE',
    'VEHICLE_CHANGE',
    'PAX_CHANGE',
    'CANCEL',
    'OTHER'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE change_request_status AS ENUM (
    'OPEN',
    'QUOTED',
    'APPROVED',
    'REJECTED',
    'APPLIED',
    'CLOSED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES users(id),
  type change_request_type NOT NULL,
  payload_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  status change_request_status DEFAULT 'OPEN' NOT NULL,
  price_difference_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  staff_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_change_requests_tour ON change_requests(tour_id);

-- 14. Train Rates & Railway Queue (Section 4.5, OPS-06)
CREATE TABLE IF NOT EXISTS train_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_place_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  destination_place_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  seat_class VARCHAR(20) DEFAULT 'FIRST_AC' NOT NULL,
  rate_usd_per_person NUMERIC(10,2) NOT NULL CHECK (rate_usd_per_person >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_train_rate_leg_class UNIQUE (origin_place_id, destination_place_id, seat_class)
);

CREATE TABLE IF NOT EXISTS railway_queue_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_stop_id UUID NOT NULL REFERENCES tour_stops(id) ON DELETE CASCADE,
  train_date DATE NOT NULL,
  alert_at DATE NOT NULL,
  status train_ticket_status DEFAULT 'WAITING_30_DAY_WINDOW' NOT NULL,
  fallback_preference TEXT,
  assigned_to UUID REFERENCES users(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_railway_queue_date ON railway_queue_items(train_date);
CREATE INDEX IF NOT EXISTS idx_railway_queue_alert ON railway_queue_items(alert_at);

-- 15. Documents Vault (Section 5.4)
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tour_id UUID REFERENCES tours(id) ON DELETE SET NULL,
  kind VARCHAR(30) NOT NULL, -- 'PASSPORT_SCAN', 'BANK_SLIP', 'OTHER'
  storage_path TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'ACTIVE' NOT NULL,
  uploaded_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  delete_after TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_documents_tour ON documents(tour_id);

-- 16. OTP Codes (Section 4.9)
CREATE TABLE IF NOT EXISTS otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  channel VARCHAR(20) DEFAULT 'WHATSAPP' NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INT DEFAULT 0 NOT NULL,
  max_attempts INT DEFAULT 5 NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone);

-- 17. Notifications & Templates (Section 4.10)
CREATE TABLE IF NOT EXISTS notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  channel VARCHAR(20) NOT NULL,
  subject TEXT,
  body_template TEXT NOT NULL,
  version INT DEFAULT 1 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  template_name TEXT NOT NULL,
  channel VARCHAR(20) NOT NULL,
  destination TEXT NOT NULL,
  payload_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  status VARCHAR(20) DEFAULT 'QUEUED' NOT NULL,
  attempts INT DEFAULT 0 NOT NULL,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_user_id);

-- 18. SOS Events (OPS-11)
CREATE TABLE IF NOT EXISTS sos_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  lat NUMERIC(9,6) NOT NULL,
  lng NUMERIC(9,6) NOT NULL,
  accuracy NUMERIC(8,2),
  message TEXT,
  status VARCHAR(20) DEFAULT 'OPEN' NOT NULL,
  acknowledged_by UUID REFERENCES users(id),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sos_tour ON sos_events(tour_id);
CREATE INDEX IF NOT EXISTS idx_sos_status ON sos_events(status);

-- 19. Curated Packages, Content & Enquiries (Section 4.5, 6.2)
CREATE TABLE IF NOT EXISTS curated_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  hero_image TEXT NOT NULL,
  recommended_days INT NOT NULL CHECK (recommended_days > 0),
  starting_price_usd NUMERIC(10,2) NOT NULL CHECK (starting_price_usd >= 0),
  is_published BOOLEAN DEFAULT FALSE NOT NULL,
  seo_meta_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS curated_package_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curated_package_id UUID NOT NULL REFERENCES curated_packages(id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  stop_order INT NOT NULL,
  nights INT DEFAULT 1 NOT NULL,
  included_attractions JSONB DEFAULT '[]'::jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_curated_stops_package ON curated_package_stops(curated_package_id);

CREATE TABLE IF NOT EXISTS content_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  content_markdown TEXT NOT NULL,
  category VARCHAR(40) NOT NULL,
  hero_image TEXT,
  author_id UUID REFERENCES users(id),
  is_published BOOLEAN DEFAULT FALSE NOT NULL,
  seo_meta_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  message TEXT NOT NULL,
  source TEXT,
  draft_payload_json JSONB,
  status VARCHAR(20) DEFAULT 'NEW' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS job_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job TEXT NOT NULL,
  started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  finished_at TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL,
  error TEXT
);
CREATE INDEX IF NOT EXISTS idx_job_runs_job_date ON job_runs(job, started_at DESC);

