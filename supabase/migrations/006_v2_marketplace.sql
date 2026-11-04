-- ==============================================================================
-- Migration 006: Pearlians V2 Tourism Marketplace Architecture
-- Incorporating Owner-Approved Spec Changes (OSC-1 through OSC-8), DEC-010, DEC-011
-- ==============================================================================

-- 1. Update users role check to include 'INFLUENCER' (OSC-1)
ALTER TABLE IF EXISTS users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE IF EXISTS users ADD CONSTRAINT users_role_check 
  CHECK (role IN ('ADMIN', 'WEBSITE_MANAGER', 'CUSTOMER', 'HOTEL_OWNER', 'VEHICLE_OWNER', 'INFLUENCER'));

-- 2. Influencer Program (OSC-7, WS7)
CREATE TABLE IF NOT EXISTS influencers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  public_id TEXT UNIQUE NOT NULL, -- e.g. 'INF-00101'
  referral_code TEXT UNIQUE NOT NULL, -- e.g. 'ceylon-vibes'
  full_legal_name TEXT NOT NULL,
  nic_passport_encrypted TEXT,
  dob DATE,
  whatsapp_phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT,
  university_or_org TEXT,
  social_handles JSONB DEFAULT '{}'::jsonb,
  audience_size INT DEFAULT 0,
  bank_details_encrypted TEXT,
  tax_id TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL' 
    CHECK (status IN ('PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'BLOCKED')),
  terms_accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_influencers_referral_code ON influencers(referral_code);
CREATE INDEX IF NOT EXISTS idx_influencers_status ON influencers(status);
CREATE INDEX IF NOT EXISTS idx_influencers_user_id ON influencers(user_id);

-- Clicks tracking for fraud mitigation (Q7, Q11)
CREATE TABLE IF NOT EXISTS influencer_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID REFERENCES influencers(id) ON DELETE CASCADE,
  ip_hash TEXT NOT NULL,
  country_code TEXT,
  referrer TEXT,
  is_bot BOOLEAN DEFAULT FALSE,
  user_agent_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_influencer_clicks_influencer_id ON influencer_clicks(influencer_id);
CREATE INDEX IF NOT EXISTS idx_influencer_clicks_created_at ON influencer_clicks(created_at);

-- Attributions linking travelers to influencers (30-day window, Q7)
CREATE TABLE IF NOT EXISTS influencer_attributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID REFERENCES influencers(id) ON DELETE CASCADE,
  traveler_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  tour_id UUID REFERENCES tours(id) ON DELETE SET NULL,
  attribution_cookie_id TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' 
    CHECK (status IN ('ACTIVE', 'COMPLETED', 'EXPIRED', 'DISQUALIFIED')),
  attributed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_influencer_attributions_cookie ON influencer_attributions(attribution_cookie_id);
CREATE INDEX IF NOT EXISTS idx_influencer_attributions_traveler ON influencer_attributions(traveler_user_id);

-- Commissions ledger (30% of platform realized margin, Q6)
CREATE TABLE IF NOT EXISTS influencer_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID REFERENCES influencers(id) ON DELETE CASCADE,
  tour_id UUID REFERENCES tours(id) ON DELETE CASCADE,
  booking_gross_cents INT NOT NULL,
  margin_snapshot_cents INT NOT NULL,
  commission_rate NUMERIC(5,2) NOT NULL DEFAULT 30.00,
  commission_cents INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' 
    CHECK (status IN ('PENDING', 'AVAILABLE', 'REQUESTED', 'PAID', 'REVERSED')),
  hold_until DATE,
  reversed_amount_cents INT DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_influencer_commissions_influencer ON influencer_commissions(influencer_id);
CREATE INDEX IF NOT EXISTS idx_influencer_commissions_status ON influencer_commissions(status);

-- Payouts to influencers (Manual bank transfer by ADMIN, Q9)
CREATE TABLE IF NOT EXISTS influencer_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID REFERENCES influencers(id) ON DELETE CASCADE,
  amount_usd_cents INT NOT NULL,
  exchange_rate_lkr NUMERIC(10,2) NOT NULL,
  amount_lkr_cents INT NOT NULL,
  bank_reference TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'REQUESTED' 
    CHECK (status IN ('REQUESTED', 'APPROVED', 'PAID', 'REJECTED')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  processed_by UUID REFERENCES users(id)
);

-- 3. Partner Pricing & Inventory Model (OSC-3, WS2)
-- Relational room types replacing JSON blobs (E14)
CREATE TABLE IF NOT EXISTS hotel_room_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID REFERENCES hotels(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  bed_layouts_json JSONB NOT NULL DEFAULT '[]'::jsonb, -- e.g. [{"bed": "king", "count": 1, "sleeps": 2}]
  max_adults INT NOT NULL DEFAULT 2,
  max_children INT NOT NULL DEFAULT 1,
  max_occupancy INT NOT NULL DEFAULT 3,
  extra_beds_available INT NOT NULL DEFAULT 0,
  extra_bed_sleeps INT NOT NULL DEFAULT 1,
  room_count_inventory INT NOT NULL DEFAULT 5,
  accessibility_flags JSONB DEFAULT '{"ground_floor": false, "step_free": false, "elevator_accessible": false}'::jsonb,
  partner_rate_usd_cents INT NOT NULL DEFAULT 10000, -- in USD cents
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hotel_room_types_hotel_id ON hotel_room_types(hotel_id);

-- Meal plans per hotel
CREATE TABLE IF NOT EXISTS hotel_meal_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID REFERENCES hotels(id) ON DELETE CASCADE,
  meal_plan TEXT NOT NULL CHECK (meal_plan IN ('bb', 'hb', 'fb')),
  adult_rate_usd_cents INT NOT NULL,
  child_rate_usd_cents INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (hotel_id, meal_plan)
);

-- Vehicle Route Prices set by Drivers/Partners (OSC-3)
CREATE TABLE IF NOT EXISTS vehicle_route_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE CASCADE,
  origin_destination_id TEXT NOT NULL,
  dest_destination_id TEXT NOT NULL,
  vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('car', 'van', 'jeep', 'minibus', 'bus', 'train', 'own')),
  partner_price_usd_cents INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('APPROVED', 'PENDING_REVIEW', 'REJECTED')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (vehicle_id, origin_destination_id, dest_destination_id, vehicle_type)
);

CREATE INDEX IF NOT EXISTS idx_vehicle_route_prices_lookup 
  ON vehicle_route_prices(origin_destination_id, dest_destination_id, vehicle_type, status);

-- Driver Home Bases & Service Radius (WS2, Q15)
CREATE TABLE IF NOT EXISTS driver_home_bases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  village_town TEXT NOT NULL,
  district TEXT NOT NULL,
  province TEXT NOT NULL,
  lat NUMERIC(9,6) NOT NULL,
  lng NUMERIC(9,6) NOT NULL,
  nearest_destination_id TEXT NOT NULL,
  service_radius_km INT NOT NULL DEFAULT 60,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (driver_user_id)
);

-- Booking Line Snapshots (WS3: Immutable financial record at checkout)
CREATE TABLE IF NOT EXISTS booking_line_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID REFERENCES tours(id) ON DELETE CASCADE,
  line_type TEXT NOT NULL CHECK (line_type IN ('HOTEL', 'VEHICLE', 'ACTIVITY', 'PERMIT', 'TRAIN', 'MEAL', 'BATTA')),
  description TEXT NOT NULL,
  partner_price_usd_cents INT NOT NULL,
  margin_percent NUMERIC(5,2) NOT NULL DEFAULT 30.00,
  customer_price_usd_cents INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_booking_line_snapshots_tour ON booking_line_snapshots(tour_id);

-- Attraction Options Model (OSC-8)
ALTER TABLE IF EXISTS attractions 
  ADD COLUMN IF NOT EXISTS options_model TEXT NOT NULL DEFAULT 'VARIANTS' 
  CHECK (options_model IN ('VARIANTS', 'TICKET_ONLY'));

-- 4. Initial App Settings for V2 Marketplace & Hero Video (DEC-010, DEC-011)
INSERT INTO app_settings (key, value, description)
VALUES 
  ('platform_margin_percent', '30.0', 'Platform markup margin percentage added on top of partner prices (OSC-3)'),
  ('partner_price_band_percent', '15.0', 'Allowed price adjustment percentage before requiring admin approval (Q5)'),
  ('influencer_commission_percent', '30.0', 'Percentage of realized platform margin awarded to influencers (OSC-7)'),
  ('influencer_payout_hold_days', '3', 'Hold duration in days after tour completion before commission becomes available (Q6)'),
  ('influencer_min_payout_usd', '50', 'Minimum earnings in USD before an influencer can request payout (Q9)'),
  ('driver_home_base_radius_km', '60', 'Service radius in km around driver home base for assignment matching (Q15)'),
  ('driver_batta_nightly_usd', '15', 'Nightly overnight driver allowance when away from home base (Q13)'),
  ('admin_bootstrap_claimed', 'false', 'Flag indicating whether the one-time admin bootstrap has been executed (OSC-2)'),
  ('homepage_hero_media', '{"type":"video","url":"/media/hero-video.mp4","active":true}', 'Website Manager configurable hero background video with low-signal fallback (DEC-011)')
ON CONFLICT (key) DO UPDATE 
SET value = EXCLUDED.value, description = EXCLUDED.description;

-- 5. Row-Level Security Policies for V2 Tables
ALTER TABLE influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_attributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE influencer_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_meal_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicle_route_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE driver_home_bases ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_line_snapshots ENABLE ROW LEVEL SECURITY;

-- Influencers: view own profile; ADMIN & WEBSITE_MANAGER have full CRUD
CREATE POLICY influencers_owner_access ON influencers
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER'))
  WITH CHECK (user_id = auth.uid() OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER'));

-- Influencer Commissions: read own ledger; ADMIN full access
CREATE POLICY influencer_commissions_read ON influencer_commissions
  FOR SELECT TO authenticated
  USING (
    influencer_id IN (SELECT id FROM influencers WHERE user_id = auth.uid())
    OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER')
  );

-- Influencer Payouts: request own payout; ADMIN manages payouts
CREATE POLICY influencer_payouts_access ON influencer_payouts
  FOR ALL TO authenticated
  USING (
    influencer_id IN (SELECT id FROM influencers WHERE user_id = auth.uid())
    OR auth.jwt() ->> 'role' = 'ADMIN'
  )
  WITH CHECK (
    influencer_id IN (SELECT id FROM influencers WHERE user_id = auth.uid())
    OR auth.jwt() ->> 'role' = 'ADMIN'
  );

-- Vehicle Route Prices: vehicle partner manages own routes; ADMIN/MANAGER view all
CREATE POLICY vehicle_route_prices_owner ON vehicle_route_prices
  FOR ALL TO authenticated
  USING (
    vehicle_id IN (SELECT linked_vehicle_id FROM users WHERE id = auth.uid())
    OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER')
  )
  WITH CHECK (
    vehicle_id IN (SELECT linked_vehicle_id FROM users WHERE id = auth.uid())
    OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER')
  );

-- Hotel Room Types: hotelier manages own room types; ADMIN/MANAGER view all
CREATE POLICY hotel_room_types_owner ON hotel_room_types
  FOR ALL TO authenticated
  USING (
    hotel_id IN (SELECT linked_hotel_id FROM users WHERE id = auth.uid())
    OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER')
  )
  WITH CHECK (
    hotel_id IN (SELECT linked_hotel_id FROM users WHERE id = auth.uid())
    OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER')
  );

-- Booking Line Snapshots: Customer views customer price only; ADMIN views full margin
CREATE POLICY booking_line_snapshots_read ON booking_line_snapshots
  FOR SELECT TO authenticated
  USING (
    tour_id IN (SELECT id FROM tours WHERE customer_user_id = auth.uid())
    OR auth.jwt() ->> 'role' IN ('ADMIN', 'WEBSITE_MANAGER')
  );
