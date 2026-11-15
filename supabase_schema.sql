-- ============================================================================
-- TRIPTOLANKA LUXURY SRI LANKA SAFARIS — SUPABASE POSTGRESQL SCHEMA (V3)
-- Supports: 5-Role RBAC (ADMIN, WEBSITE_MANAGER, CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER),
-- Place-First Routing with Route Order Indexes, Attractions & Duration Formulas,
-- Hotel Room Types with Bed Capacities, Vehicle Seat & Luggage Fit Capacities,
-- Point-to-Point Route Pricing Matrix Legs, 4-Stage Progressive Checkout,
-- Pre-Arrival Concierge Manifests & WhatsApp OTP Verification State.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS TABLE (5 Roles: ADMIN, WEBSITE_MANAGER, CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('ADMIN', 'WEBSITE_MANAGER', 'CUSTOMER', 'HOTEL_OWNER', 'VEHICLE_OWNER')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED')),
  linked_hotel_id TEXT,
  linked_vehicle_id TEXT,
  nationality TEXT,
  passport_or_nic TEXT,
  dietary_pref TEXT DEFAULT 'None',
  emergency_contact TEXT,
  preferred_currency TEXT DEFAULT 'USD' CHECK (preferred_currency IN ('USD', 'EUR', 'LKR')),
  preferred_theme TEXT DEFAULT 'AUTO' CHECK (preferred_theme IN ('AUTO', 'NIGHT', 'DAY')),
  -- Partner-specific metadata
  hotel_contact_person TEXT,
  reception_hotline TEXT,
  check_in_policy_notes TEXT,
  driver_license_no TEXT,
  vehicle_plate_no TEXT,
  roadside_emergency_contact TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. PARTNER BLACKOUT DATES TABLE (Hotel & Vehicle Maintenance / Blockout Dates)
CREATE TABLE IF NOT EXISTS public.partner_blackout_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('HOTEL', 'VEHICLE')),
  entity_id TEXT NOT NULL,
  blocked_date DATE NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. AUDIT LOGS TABLE (Immutable Admin & Partner Operational Activity Trail)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name TEXT,
  actor_role TEXT,
  action_type TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. DESTINATIONS TABLE (Place-First Geography with Route Order Indexes)
CREATE TABLE IF NOT EXISTS public.destinations (
  id INTEGER PRIMARY KEY,
  route_order_index INTEGER NOT NULL DEFAULT 50,
  name TEXT NOT NULL,
  tag TEXT NOT NULL,
  emoji TEXT NOT NULL,
  description TEXT NOT NULL,
  full_story TEXT,
  best_season TEXT,
  recommended_min_hours INTEGER DEFAULT 4,
  image_url TEXT NOT NULL,
  gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  recommended_places JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_transport_id TEXT NOT NULL DEFAULT 'jeep',
  entry_ticket_fee NUMERIC(10, 2) NOT NULL DEFAULT 35.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ATTRACTIONS & PACKAGES TABLE (Module 1 & 4)
CREATE TABLE IF NOT EXISTS public.attractions (
  id TEXT PRIMARY KEY,
  destination_id INTEGER NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🎟️',
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficulty TEXT NOT NULL DEFAULT 'Easy' CHECK (difficulty IN ('Easy', 'Moderate', 'Strenuous')),
  typical_hours NUMERIC(4, 1) NOT NULL DEFAULT 3.0,
  packages JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. HOTELS & ROOM TYPES TABLE (Module 3 & 4)
CREATE TABLE IF NOT EXISTS public.hotels (
  id TEXT PRIMARY KEY,
  destination_id INTEGER NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  owner_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  owner_email TEXT,
  name TEXT NOT NULL,
  star_tier INTEGER NOT NULL DEFAULT 5,
  tier_tag TEXT NOT NULL,
  price_label TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🏰',
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  check_in_time TEXT DEFAULT '14:00',
  check_out_time TEXT DEFAULT '11:00',
  rate_per_night NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_room_inventory INTEGER NOT NULL DEFAULT 8,
  has_free_driver_quarters BOOLEAN NOT NULL DEFAULT TRUE,
  bb_rate NUMERIC(10, 2) NOT NULL DEFAULT 15,
  hb_rate NUMERIC(10, 2) NOT NULL DEFAULT 35,
  fb_rate NUMERIC(10, 2) NOT NULL DEFAULT 55,
  room_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. VEHICLES TABLE (Module 2 & 3: Seats, Luggage & Comfort Specs)
CREATE TABLE IF NOT EXISTS public.vehicles (
  id TEXT PRIMARY KEY,
  owner_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  owner_email TEXT,
  category_type TEXT NOT NULL DEFAULT 'van' CHECK (category_type IN ('jeep', 'van', 'car', 'bus', 'train', 'own')),
  name TEXT NOT NULL,
  tag TEXT NOT NULL,
  price_label TEXT NOT NULL,
  emoji TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  rate_per_day NUMERIC(10, 2) NOT NULL DEFAULT 0,
  max_pax INTEGER NOT NULL DEFAULT 6,
  max_seats INTEGER NOT NULL DEFAULT 6,
  max_suitcases INTEGER NOT NULL DEFAULT 4,
  max_cabin_bags INTEGER NOT NULL DEFAULT 4,
  retention_rate_per_day NUMERIC(10, 2) NOT NULL DEFAULT 45,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_fleet_inventory INTEGER NOT NULL DEFAULT 5,
  driver_name TEXT NOT NULL DEFAULT 'DWC Senior Naturalist Chauffeur',
  driver_contact TEXT NOT NULL DEFAULT '+94 70 177 5656',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. ROUTE PRICING MATRIX TABLE (Module 2.3: Admin Point-to-Point Leg Rates)
CREATE TABLE IF NOT EXISTS public.route_pricing_matrix (
  id TEXT PRIMARY KEY,
  origin_id TEXT NOT NULL,
  origin_name TEXT NOT NULL,
  destination_id TEXT NOT NULL,
  destination_name TEXT NOT NULL,
  rates JSONB NOT NULL DEFAULT '{}'::jsonb,
  local_day_rate NUMERIC(10, 2) NOT NULL DEFAULT 45.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. TOURS TABLE (Master Customer Bookings + 4-Stage Progressive Data)
CREATE TABLE IF NOT EXISTS public.tours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_nationality TEXT,
  customer_passport_or_nic TEXT,
  customer_dietary_pref TEXT DEFAULT 'None',
  customer_emergency_contact TEXT,
  residency_tier TEXT DEFAULT 'FOREIGN' CHECK (residency_tier IN ('FOREIGN', 'SAARC', 'SRI_LANKAN')),
  luggage_checked INTEGER DEFAULT 2,
  luggage_cabin INTEGER DEFAULT 2,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PAID_LOCKED', 'COMPLETED')),
  payment_status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID', 'DEPOSIT_PAID', 'FULLY_PAID')),
  payment_option TEXT NOT NULL DEFAULT 'FULL_100' CHECK (payment_option IN ('FULL_100', 'DEPOSIT_30')),
  payment_gateway TEXT NOT NULL DEFAULT 'STRIPE' CHECK (payment_gateway IN ('STRIPE', 'PAYHERE', 'SANDBOX')),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'EUR', 'LKR')),
  adults INTEGER NOT NULL DEFAULT 2,
  kids INTEGER NOT NULL DEFAULT 0,
  infants INTEGER NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  airport_pickup BOOLEAN NOT NULL DEFAULT TRUE,
  airport_dropoff BOOLEAN NOT NULL DEFAULT TRUE,
  -- Stage 4 Pre-Arrival Concierge Data
  arrival_flight_number TEXT,
  arrival_date DATE,
  arrival_time TEXT,
  pickup_location TEXT DEFAULT 'Bandaranaike International Airport (BIA)',
  departure_flight_number TEXT,
  departure_date DATE,
  departure_time TEXT,
  dropoff_location TEXT DEFAULT 'Bandaranaike International Airport (BIA)',
  airport_paging_name TEXT,
  bedding_setup TEXT DEFAULT 'KING' CHECK (bedding_setup IN ('KING', 'TWIN')),
  special_occasion TEXT DEFAULT 'NONE' CHECK (special_occasion IN ('NONE', 'HONEYMOON', 'BIRTHDAY', 'ANNIVERSARY')),
  pre_arrival_completed BOOLEAN NOT NULL DEFAULT FALSE,
  special_requests TEXT,
  driver_batta_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
  estimated_total_usd NUMERIC(10, 2) NOT NULL DEFAULT 0,
  amount_paid_usd NUMERIC(10, 2) NOT NULL DEFAULT 0,
  balance_due_usd NUMERIC(10, 2) NOT NULL DEFAULT 0,
  unlocked_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  review_rating INTEGER CHECK (review_rating BETWEEN 1 AND 5),
  review_comment TEXT,
  review_photo_url TEXT,
  review_approved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. TOUR_DAYS TABLE (Day-by-Day Itinerary + Room Type & Multi-Vehicle Allocations)
CREATE TABLE IF NOT EXISTS public.tour_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id UUID NOT NULL REFERENCES public.tours(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  day_date DATE NOT NULL,
  calculated_days INTEGER NOT NULL DEFAULT 1,
  plan_mode TEXT NOT NULL DEFAULT 'RECOMMENDED' CHECK (plan_mode IN ('RECOMMENDED', 'CUSTOM')),
  destination_id INTEGER NOT NULL REFERENCES public.destinations(id),
  selected_places JSONB NOT NULL DEFAULT '[]'::jsonb,
  selected_attraction_package_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_place_text TEXT DEFAULT '',
  transport_id TEXT NOT NULL REFERENCES public.vehicles(id),
  vehicle_quantity INTEGER NOT NULL DEFAULT 1,
  hotel_id TEXT NOT NULL REFERENCES public.hotels(id),
  room_type_id TEXT,
  room_quantity INTEGER NOT NULL DEFAULT 1,
  meal_plan_id TEXT NOT NULL DEFAULT 'hb' CHECK (meal_plan_id IN ('bb', 'hb', 'fb', 'own_food')),
  rooms_booked INTEGER NOT NULL DEFAULT 1,
  vehicles_booked INTEGER NOT NULL DEFAULT 1,
  driver_batta_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  hotel_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (hotel_status IN ('PENDING', 'CONFIRMED', 'REJECTED')),
  vehicle_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (vehicle_status IN ('PENDING', 'CONFIRMED', 'REJECTED')),
  hotel_rejection_note TEXT,
  vehicle_rejection_note TEXT,
  UNIQUE (tour_id, day_number)
);

CREATE INDEX IF NOT EXISTS idx_tour_days_date_hotel ON public.tour_days(day_date, hotel_id);
CREATE INDEX IF NOT EXISTS idx_tour_days_date_vehicle ON public.tour_days(day_date, transport_id);
CREATE INDEX IF NOT EXISTS idx_tours_customer_email ON public.tours(customer_email);
CREATE INDEX IF NOT EXISTS idx_tours_booking_ref ON public.tours(booking_ref);
CREATE INDEX IF NOT EXISTS idx_blackout_entity_date ON public.partner_blackout_dates(entity_type, entity_id, blocked_date);

-- 11. PUBLIC VERIFIED REVIEWS & RATINGS TABLE
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT REFERENCES public.tours(booking_ref) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_country TEXT DEFAULT 'United Kingdom',
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  comment TEXT NOT NULL,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_status ON public.reviews(status);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- Roles: ADMIN, WEBSITE_MANAGER, CUSTOMER, HOTEL_OWNER, VEHICLE_OWNER
-- ============================================================================

-- A. USERS TABLE RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own profile"
  ON public.users FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users update own profile"
  ON public.users FOR UPDATE TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Admins manage all users"
  ON public.users FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- B. DESTINATIONS TABLE RLS (Public read, Admin & Manager write)
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read destinations"
  ON public.destinations FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Admins and Managers manage destinations"
  ON public.destinations FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- C. ATTRACTIONS TABLE RLS (Public read, Admin & Manager write)
ALTER TABLE public.attractions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read attractions"
  ON public.attractions FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Admins and Managers manage attractions"
  ON public.attractions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- D. HOTELS TABLE RLS (Public read, Hotel Owner update own, Admin & Manager manage)
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read hotels"
  ON public.hotels FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Hotel owners update own hotel details"
  ON public.hotels FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

CREATE POLICY "Admins and Managers manage hotels"
  ON public.hotels FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- E. VEHICLES TABLE RLS (Public read, Vehicle Owner update own, Admin & Manager manage)
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read vehicles"
  ON public.vehicles FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Vehicle owners update own vehicle details"
  ON public.vehicles FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

CREATE POLICY "Admins and Managers manage vehicles"
  ON public.vehicles FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- F. ROUTE PRICING MATRIX TABLE RLS
ALTER TABLE public.route_pricing_matrix ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read route matrix"
  ON public.route_pricing_matrix FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Admins and Managers manage route matrix"
  ON public.route_pricing_matrix FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- G. TOURS TABLE RLS (Customer isolation, Partner manifest access, Admin & Manager full)
ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers view own bookings"
  ON public.tours FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR customer_email = auth.jwt() ->> 'email');

CREATE POLICY "Customers create own bookings"
  ON public.tours FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid() OR customer_email = auth.jwt() ->> 'email');

CREATE POLICY "Partners view assigned tour manifests"
  ON public.tours FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tour_days td
      JOIN public.users u ON u.id = auth.uid()
      WHERE td.tour_id = public.tours.id
      AND (
        (u.role = 'HOTEL_OWNER' AND td.hotel_id = u.linked_hotel_id)
        OR (u.role = 'VEHICLE_OWNER' AND td.transport_id = u.linked_vehicle_id)
      )
    )
  );

CREATE POLICY "Admins and Managers manage all tours"
  ON public.tours FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- H. TOUR_DAYS TABLE RLS
ALTER TABLE public.tour_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers view tour days of own tours"
  ON public.tour_days FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tours t
      WHERE t.id = public.tour_days.tour_id
      AND (t.customer_id = auth.uid() OR t.customer_email = auth.jwt() ->> 'email')
    )
  );

CREATE POLICY "Partners view and update assigned day status"
  ON public.tour_days FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND (
        (u.role = 'HOTEL_OWNER' AND public.tour_days.hotel_id = u.linked_hotel_id)
        OR (u.role = 'VEHICLE_OWNER' AND public.tour_days.transport_id = u.linked_vehicle_id)
      )
    )
  );

CREATE POLICY "Admins and Managers manage all tour days"
  ON public.tour_days FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- I. PARTNER BLACKOUT DATES RLS
ALTER TABLE public.partner_blackout_dates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read partner blackouts"
  ON public.partner_blackout_dates FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Partners manage own blackout dates"
  ON public.partner_blackout_dates FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND (
        (entity_type = 'HOTEL' AND entity_id = u.linked_hotel_id)
        OR (entity_type = 'VEHICLE' AND entity_id = u.linked_vehicle_id)
      )
    )
  );

CREATE POLICY "Admins and Managers manage all blackout dates"
  ON public.partner_blackout_dates FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- J. AUDIT LOGS RLS (Append-only by system, read by Admin & Manager)
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users log audit events"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Admins and Managers read audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));

-- K. REVIEWS RLS
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public view approved reviews"
  ON public.reviews FOR SELECT TO anon, authenticated
  USING (status = 'APPROVED');

CREATE POLICY "Authenticated customers insert reviews"
  ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Admins and Managers moderate reviews"
  ON public.reviews FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role IN ('ADMIN', 'WEBSITE_MANAGER')));
