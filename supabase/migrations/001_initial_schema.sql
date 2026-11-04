-- ==============================================================================
-- PEARLIANS DMC ERP: SCHEMA DEFINITIONS, ENUMS, EXTENSIONS & CORE TABLES
-- Migration: 001_initial_schema.sql
-- ==============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Enumerations
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM (
    'ADMIN',
    'WEBSITE_MANAGER',
    'CUSTOMER',
    'HOTEL_OWNER',
    'VEHICLE_OWNER'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE user_status AS ENUM (
    'ACTIVE',
    'PENDING_APPROVAL',
    'SUSPENDED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE residency_tier AS ENUM (
    'FOREIGN',
    'SAARC',
    'LOCAL_NIC'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE vehicle_type AS ENUM (
    'car',
    'van',
    'jeep',
    'bus',
    'train',
    'own'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE season_applies_to AS ENUM (
    'HOTEL',
    'VEHICLE',
    'ALL'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE entity_type AS ENUM (
    'HOTEL',
    'VEHICLE'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE tour_status AS ENUM (
    'DRAFT',
    'PAID_LOCKED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM (
    'UNPAID',
    'DEPOSIT_PAID',
    'FULLY_PAID',
    'PARTIALLY_REFUNDED',
    'REFUNDED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE payment_plan AS ENUM (
    'DEPOSIT_30',
    'FULL_100'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE payment_gateway AS ENUM (
    'PAYHERE',
    'STRIPE',
    'WIRE_TRANSFER'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE dispatch_status AS ENUM (
    'UNASSIGNED',
    'PENDING_PARTNER_CONFIRMATION',
    'CONFIRMED',
    'REJECTED_UNAVAILABLE',
    'BREAKDOWN_REPORTED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE train_ticket_status AS ENUM (
    'NONE',
    'WAITING_30_DAY_WINDOW',
    'ALERTED',
    'BOOKED',
    'FALLBACK_USED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE review_status AS ENUM (
    'PENDING',
    'APPROVED',
    'HIDDEN'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 3. Core Tables from THE SPEC (DB-01 to DB-13)

-- DB-01: users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  phone_verified BOOLEAN DEFAULT FALSE NOT NULL,
  avatar_url TEXT,
  role user_role DEFAULT 'CUSTOMER' NOT NULL,
  status user_status DEFAULT 'ACTIVE' NOT NULL,
  linked_hotel_id UUID,
  linked_vehicle_id UUID,
  sltda_or_brn_number TEXT,
  residency_tier residency_tier DEFAULT 'FOREIGN' NOT NULL,
  nationality TEXT,
  passport_or_nic_encrypted TEXT,
  dietary_flags JSONB DEFAULT '[]'::jsonb NOT NULL,
  emergency_contact_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  preferred_currency VARCHAR(3) DEFAULT 'USD' NOT NULL,
  preferred_theme VARCHAR(10) DEFAULT 'system' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- DB-02: destinations
CREATE TABLE IF NOT EXISTS destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tag TEXT NOT NULL,
  emoji TEXT,
  route_order_index INT NOT NULL,
  lat NUMERIC(9,6) NOT NULL,
  lng NUMERIC(9,6) NOT NULL,
  cover_image TEXT NOT NULL,
  gallery_images JSONB DEFAULT '[]'::jsonb NOT NULL,
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  best_months JSONB DEFAULT '[]'::jsonb NOT NULL,
  monsoon_advisory TEXT,
  difficulty_rating VARCHAR(20) DEFAULT 'EASY' NOT NULL,
  terrain_type VARCHAR(50) NOT NULL,
  local_extra_day_vehicle_rates_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  packing_tips JSONB DEFAULT '[]'::jsonb NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_destinations_route_order ON destinations(route_order_index);

-- DB-03: attractions
CREATE TABLE IF NOT EXISTS attractions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category_tag TEXT NOT NULL,
  emoji TEXT,
  cover_image TEXT NOT NULL,
  gallery_images JSONB DEFAULT '[]'::jsonb NOT NULL,
  description TEXT NOT NULL,
  opening_hours TEXT,
  dress_code_advisory TEXT,
  foreign_adult_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  foreign_child_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  saarc_adult_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  saarc_child_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  local_nic_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  jeep_entrance_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  packages_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attractions_destination ON attractions(destination_id);

-- DB-04: hotels
CREATE TABLE IF NOT EXISTS hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  tier VARCHAR(20) DEFAULT 'BOUTIQUE' NOT NULL,
  cover_image TEXT NOT NULL,
  gallery_images JSONB DEFAULT '[]'::jsonb NOT NULL,
  check_in_time VARCHAR(10) DEFAULT '14:00' NOT NULL,
  check_out_time VARCHAR(10) DEFAULT '11:00' NOT NULL,
  reception_phone TEXT,
  amenities JSONB DEFAULT '[]'::jsonb NOT NULL,
  provides_driver_quarters BOOLEAN DEFAULT FALSE NOT NULL,
  commission_percent NUMERIC(5,2) DEFAULT 15.00 NOT NULL,
  meal_rates_json JSONB DEFAULT '{"bb": 0, "hb": 0, "fb": 0}'::jsonb NOT NULL,
  christmas_gala_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  nye_gala_fee_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  room_types_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hotels_destination ON hotels(destination_id);
CREATE INDEX IF NOT EXISTS idx_hotels_owner ON hotels(owner_user_id);

-- DB-05: vehicles
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  vehicle_type vehicle_type DEFAULT 'van' NOT NULL,
  exterior_photo TEXT NOT NULL,
  interior_photos JSONB DEFAULT '[]'::jsonb NOT NULL,
  max_passengers INT NOT NULL CHECK (max_passengers > 0),
  max_luggage INT NOT NULL CHECK (max_luggage >= 0),
  max_cabin_bags INT NOT NULL CHECK (max_cabin_bags >= 0),
  features JSONB DEFAULT '[]'::jsonb NOT NULL,
  driver_name TEXT NOT NULL,
  driver_photo TEXT,
  driver_phone TEXT NOT NULL,
  languages_spoken JSONB DEFAULT '["English"]'::jsonb NOT NULL,
  experience_years INT DEFAULT 1 NOT NULL,
  sltda_license_no TEXT,
  plate_number TEXT NOT NULL,
  insurance_expiry_date DATE NOT NULL,
  commission_percent NUMERIC(5,2) DEFAULT 15.00 NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vehicles_owner ON vehicles(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_type ON vehicles(vehicle_type);

-- DB-06: route_pricing_matrix
CREATE TABLE IF NOT EXISTS route_pricing_matrix (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_place_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  destination_place_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  car_rate_usd NUMERIC(10,2) NOT NULL,
  van_rate_usd NUMERIC(10,2) NOT NULL,
  jeep_rate_usd NUMERIC(10,2) NOT NULL,
  bus_rate_usd NUMERIC(10,2) NOT NULL,
  train_baggage_transfer_rate_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_route_pricing_origin_destination UNIQUE (origin_place_id, destination_place_id)
);
CREATE INDEX IF NOT EXISTS idx_route_matrix_origin ON route_pricing_matrix(origin_place_id);
CREATE INDEX IF NOT EXISTS idx_route_matrix_dest ON route_pricing_matrix(destination_place_id);

-- DB-07: seasonal_pricing_rules
CREATE TABLE IF NOT EXISTS seasonal_pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  multiplier NUMERIC(4,2) NOT NULL CHECK (multiplier > 0),
  applies_to season_applies_to DEFAULT 'ALL' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- DB-08: partner_blackout_dates
CREATE TABLE IF NOT EXISTS partner_blackout_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type entity_type NOT NULL,
  entity_id UUID NOT NULL,
  room_type_id TEXT,
  blocked_date DATE NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT uq_partner_blackout UNIQUE (entity_type, entity_id, room_type_id, blocked_date)
);
CREATE INDEX IF NOT EXISTS idx_blackout_entity_date ON partner_blackout_dates(entity_type, entity_id, blocked_date);

-- DB-09: tours (Master Bookings)
CREATE TABLE IF NOT EXISTS tours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status tour_status DEFAULT 'DRAFT' NOT NULL,
  payment_status payment_status DEFAULT 'UNPAID' NOT NULL,
  payment_plan payment_plan DEFAULT 'DEPOSIT_30' NOT NULL,
  gateway_used payment_gateway,
  gross_total_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  discount_total_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  net_total_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  amount_paid_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  balance_due_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  estimated_net_profit_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  start_date DATE,
  end_date DATE,
  total_days INT DEFAULT 1 NOT NULL,
  adults INT DEFAULT 1 NOT NULL CHECK (adults > 0),
  children INT DEFAULT 0 NOT NULL CHECK (children >= 0),
  child_ages JSONB DEFAULT '[]'::jsonb NOT NULL,
  infants INT DEFAULT 0 NOT NULL CHECK (infants >= 0),
  residency_tier residency_tier DEFAULT 'FOREIGN' NOT NULL,
  use_whole_tour_vehicle BOOLEAN DEFAULT TRUE NOT NULL,
  whole_tour_vehicle_type vehicle_type DEFAULT 'van',
  whole_tour_vehicle_qty INT DEFAULT 1 NOT NULL,
  pickup_mode VARCHAR(40) DEFAULT 'BIA_AIRPORT' NOT NULL,
  pickup_address TEXT,
  dropoff_mode VARCHAR(40) DEFAULT 'BIA_AIRPORT' NOT NULL,
  large_suitcases INT DEFAULT 0 NOT NULL,
  cabin_bags INT DEFAULT 0 NOT NULL,
  oversized_gear JSONB DEFAULT '[]'::jsonb NOT NULL,
  bedding_pref VARCHAR(30) DEFAULT 'KING' NOT NULL,
  dietary_flags JSONB DEFAULT '[]'::jsonb NOT NULL,
  special_occasion VARCHAR(30),
  guide_language VARCHAR(30) DEFAULT 'English' NOT NULL,
  arrival_flight_no TEXT,
  arrival_time VARCHAR(10),
  departure_flight_no TEXT,
  departure_time VARCHAR(10),
  paging_board_name TEXT,
  passengers_manifest_encrypted_json JSONB,
  qr_hmac_signature TEXT,
  pricing_snapshot_json JSONB,
  cancellation_policy_snapshot_json JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tours_customer ON tours(customer_id);
CREATE INDEX IF NOT EXISTS idx_tours_booking_ref ON tours(booking_ref);
CREATE INDEX IF NOT EXISTS idx_tours_status ON tours(status);

-- DB-10: tour_stops (Itinerary Stops)
CREATE TABLE IF NOT EXISTS tour_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  stop_index INT NOT NULL,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  calculated_days INT DEFAULT 1 NOT NULL CHECK (calculated_days > 0),
  check_in_date DATE,
  check_out_date DATE,
  selected_attraction_packages_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  custom_place_notes TEXT,
  vehicle_type vehicle_type DEFAULT 'van',
  vehicle_qty INT DEFAULT 1 NOT NULL,
  assigned_vehicle_ids JSONB DEFAULT '[]'::jsonb NOT NULL,
  vehicle_dispatch_status dispatch_status DEFAULT 'UNASSIGNED' NOT NULL,
  hotel_id UUID REFERENCES hotels(id) ON DELETE SET NULL,
  room_type_id TEXT,
  room_qty INT DEFAULT 1 NOT NULL,
  meal_plan VARCHAR(10) DEFAULT 'bb' NOT NULL,
  hotel_confirmation_status dispatch_status DEFAULT 'UNASSIGNED' NOT NULL,
  train_ticket_status train_ticket_status DEFAULT 'NONE' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tour_stops_tour ON tour_stops(tour_id);
CREATE INDEX IF NOT EXISTS idx_tour_stops_hotel ON tour_stops(hotel_id);
CREATE INDEX IF NOT EXISTS idx_tour_stops_dest ON tour_stops(destination_id);

-- DB-11: promo_codes
CREATE TABLE IF NOT EXISTS promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  discount_percent NUMERIC(5,2) DEFAULT 0.00 NOT NULL,
  discount_flat_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  min_spend_usd NUMERIC(10,2) DEFAULT 0.00 NOT NULL,
  max_uses INT,
  used_count INT DEFAULT 0 NOT NULL,
  expiry_date DATE,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- DB-12: reviews
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id UUID REFERENCES destinations(id) ON DELETE SET NULL,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  photo_urls JSONB DEFAULT '[]'::jsonb NOT NULL,
  status review_status DEFAULT 'PENDING' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_tour ON reviews(tour_id);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status);

-- DB-13: audit_logs (Forensic log)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID,
  booking_ref TEXT,
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  ip_address TEXT,
  gps_coordinates TEXT,
  metadata_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_booking ON audit_logs(booking_ref);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action_type);

