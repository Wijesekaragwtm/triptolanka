-- ==============================================================================
-- TRIPTOLANKA DMC ERP: BASELINE SEED DATA
-- Seed: seed.sql
-- ==============================================================================

-- 1. App Settings (Blueprint §4.11)
INSERT INTO app_settings (key, value, description) VALUES
  ('group_discount_min_pax', '5'::jsonb, 'Minimum headcount of adults+children above which 15% group discount applies'),
  ('group_discount_percent', '15'::jsonb, 'Group discount percentage'),
  ('full_payment_discount_percent', '5'::jsonb, 'Sequential full payment discount percentage'),
  ('deposit_percent', '30'::jsonb, 'Advance deposit percentage'),
  ('driver_batta_usd_per_night', '15'::jsonb, 'Driver allowance per night when hotel provides no driver quarters'),
  ('standard_day_hours', '8.0'::jsonb, 'Activity hours defining a touring day'),
  ('fatigue_max_hours', '5.0'::jsonb, 'Maximum single-leg driving duration before HIGH_TRANSIT_FATIGUE advisory'),
  ('fatigue_max_km', '200'::jsonb, 'Maximum single-leg road distance before HIGH_TRANSIT_FATIGUE advisory'),
  ('hold_minutes', '15'::jsonb, 'Checkout soft hold duration for card payments in minutes'),
  ('split_hold_hours', '24'::jsonb, 'Hold duration for group split payments in hours'),
  ('wire_hold_hours', '72'::jsonb, 'Hold duration for bank wire transfer in hours'),
  ('balance_due_days_before', '30'::jsonb, 'Days before tour start date when 70% balance is due'),
  ('railway_window_days', '30'::jsonb, 'Sri Lanka Railways booking window lead time in days'),
  ('railway_alert_lead_days', '31'::jsonb, 'Lead time in days for railway queue staff alerts'),
  ('referral_give_usd', '50'::jsonb, 'Discount awarded to referred traveler in USD'),
  ('referral_get_usd', '50'::jsonb, 'Credit awarded to referring traveler in USD'),
  ('referral_min_spend_usd', '500'::jsonb, 'Minimum booking spend required for referral reward eligibility'),
  ('credit_expiry_months', '12'::jsonb, 'Validity period of tour credits in months'),
  ('payout_hold_days', '3'::jsonb, 'Days after tour completion before partner payouts become eligible'),
  ('auto_refund_on_conflict_hours', '24'::jsonb, 'Hours before an unresolved conflict triggers automated refund'),
  ('tip_fee_policy', '"PLATFORM_ABSORBS"'::jsonb, 'Fee policy for digital chauffeur tips'),
  ('retention_passport_days_after_trip', '30'::jsonb, 'Days after tour completion before passport data is purged')
ON CONFLICT (key) DO NOTHING;

-- 2. Display Currencies (Blueprint §4.4)
INSERT INTO currency_settings (code, symbol, decimals, enabled_display, margin_percent) VALUES
  ('USD', '$', 2, TRUE, 0.00),
  ('LKR', 'Rs', 2, TRUE, 0.00),
  ('EUR', '€', 2, TRUE, 0.00),
  ('GBP', '£', 2, TRUE, 0.00),
  ('AUD', 'A$', 2, TRUE, 0.00),
  ('INR', '₹', 2, TRUE, 0.00)
ON CONFLICT (code) DO NOTHING;

-- 3. Default Tiered Cancellation Policy (Blueprint §1, §4.3)
INSERT INTO cancellation_policies (id, name, version, status, is_default, effective_from)
VALUES ('00000000-0000-0000-0000-000000000001'::uuid, 'Standard Tiered Cancellation Policy', 1, 'ACTIVE', TRUE, NOW())
ON CONFLICT DO NOTHING;

INSERT INTO cancellation_policy_tiers (id, policy_id, min_days_before, refund_percent, label) VALUES
  ('00000000-0000-0000-0000-000000000011'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 30, 100.00, '30 days or more before start: 100% refund'),
  ('00000000-0000-0000-0000-000000000012'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 15, 50.00, '15 to 29 days before start: 50% refund'),
  ('00000000-0000-0000-0000-000000000013'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 7, 25.00, '7 to 14 days before start: 25% refund'),
  ('00000000-0000-0000-0000-000000000014'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 0, 0.00, '0 to 6 days before start or no-show: 0% refund')
ON CONFLICT (id) DO NOTHING;

-- 4. Initial Destinations with Route Order Indices (THE SPEC §4.1)
-- Indices: 10 BIA/Negombo, 20 Sigiriya, 30 Trincomalee, 40 Kandy, 50 Nuwara Eliya/Ella, 60 Udawalawe, 70 Yala, 80 Mirissa, 90 Galle
INSERT INTO destinations (id, slug, name, tag, emoji, route_order_index, lat, lng, cover_image, short_description, full_description, difficulty_rating, terrain_type, is_active) VALUES
  ('10000000-0000-0000-0000-000000000010'::uuid, 'negombo-bia', 'Negombo & BIA Airport', 'Coastal Gateway', '✈️', 10, 7.1801, 79.8841, '/images/destinations/negombo.jpg', 'Gateway coastal town near Bandaranaike International Airport.', 'Convenient arrival and departure hub featuring golden sand beaches, colonial canals, and vibrant fish markets.', 'EASY', 'COASTAL', TRUE),
  ('10000000-0000-0000-0000-000000000020'::uuid, 'sigiriya', 'Sigiriya & Cultural Triangle', 'Ancient Wonder', '🏰', 20, 7.9570, 80.7603, '/images/destinations/sigiriya.jpg', 'Dramatic ancient rock fortress rising above royal water gardens.', 'A UNESCO World Heritage icon dating back to King Kashyapa, featuring ancient frescoes, the Mirror Wall, and panoramic summit views.', 'MODERATE', 'FOREST_ROCK', TRUE),
  ('10000000-0000-0000-0000-000000000030'::uuid, 'trincomalee', 'Trincomalee', 'Eastern Shore', '🏖️', 30, 8.5874, 81.2152, '/images/destinations/trincomalee.jpg', 'Pristine eastern coastline, whale watching, and Pigeon Island marine reserve.', 'Famous for tranquil turquoise waters at Nilaveli, ancient Koneswaram temple perched atop Swami Rock, and world-class snorkeling.', 'EASY', 'COASTAL_REEF', TRUE),
  ('10000000-0000-0000-0000-000000000040'::uuid, 'kandy', 'Kandy', 'Hill Capital', '🏛️', 40, 7.2906, 80.6337, '/images/destinations/kandy.jpg', 'Last royal capital cradled amidst mist-shrouded tropical hills.', 'Sacred home of the Temple of the Sacred Tooth Relic, scenic Kandy Lake, and lush Peradeniya Royal Botanical Gardens.', 'EASY', 'HIGHLAND', TRUE),
  ('10000000-0000-0000-0000-000000000050'::uuid, 'nuwara-eliya-ella', 'Nuwara Eliya & Ella', 'Tea Country', '☕', 50, 6.9497, 80.7891, '/images/destinations/ella.jpg', 'Rolling emerald tea plantations, dramatic waterfalls, and scenic mountain bridges.', 'Experience Little England colonial heritage, Horton Plains World''s End, and the iconic Nine Arches Demodara bridge.', 'MODERATE', 'MOUNTAIN', TRUE),
  ('10000000-0000-0000-0000-000000000060'::uuid, 'udawalawe', 'Udawalawe', 'Elephant Haven', '🐘', 60, 6.4735, 80.8988, '/images/destinations/udawalawe.jpg', 'Open savannah national park renowned for year-round wild elephant sightings.', 'Surrounding the Udawalawe reservoir, this park offers guaranteed wild elephant viewing and close proximity to the Elephant Transit Home.', 'EASY', 'SAVANNAH', TRUE),
  ('10000000-0000-0000-0000-000000000070'::uuid, 'yala', 'Yala National Park', 'Leopard Territory', '🐆', 70, 6.3725, 81.4074, '/images/destinations/yala.jpg', 'Sri Lanka''s premier wildlife sanctuary boasting the world''s highest leopard density.', 'Vast scrubland and ocean-fringed lagoons teeming with Sri Lankan leopards, sloth bears, Asian elephants, and abundant birdlife.', 'EASY', 'SCRUBLAND_COASTAL', TRUE),
  ('10000000-0000-0000-0000-000000000080'::uuid, 'mirissa', 'Mirissa', 'Southern Coast', '🐋', 80, 5.9483, 80.4578, '/images/destinations/mirissa.jpg', 'Crescent bays renowned for blue whale migrations and laid-back surf culture.', 'A vibrant southern beach destination famous for dawn blue whale expeditions, Coconut Tree Hill, and sunset beachside seafood dining.', 'EASY', 'COASTAL', TRUE),
  ('10000000-0000-0000-0000-000000000090'::uuid, 'galle', 'Galle Fort', 'Dutch Colonial', '⚓', 90, 6.0535, 80.2210, '/images/destinations/galle.jpg', '17th-century fortified citadel where European architecture meets South Asian traditions.', 'A living UNESCO monument with rampart sunsets, cobblestone lanes lined with gem boutiques, boutique cafes, and historic bastions.', 'EASY', 'COASTAL_HERITAGE', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 5. Sample Attractions with child add-on support (DEC-001)
INSERT INTO attractions (id, destination_id, name, category_tag, emoji, cover_image, description, foreign_adult_fee_usd, foreign_child_fee_usd, saarc_adult_fee_usd, saarc_child_fee_usd, local_nic_fee_usd, jeep_entrance_fee_usd, packages_json) VALUES
  ('20000000-0000-0000-0000-000000000021'::uuid, '10000000-0000-0000-0000-000000000020'::uuid, 'Sigiriya Rock Fortress', 'HERITAGE', '🏰', '/images/attractions/sigiriya-rock.jpg', 'Ancient royal citadel climb.', 36.00, 18.00, 20.00, 10.00, 2.00, 0.00,
   '[{"id": "sig-pkg-1", "name": "Morning Guided Ascent", "duration_hours": 3.5, "time_slots": ["DAWN_0530"], "price_addon_adult_usd": 40.00, "price_addon_child_usd": 20.00, "inclusions": ["Expert Archaeologist Guide", "Cold Refreshments"]}]'::jsonb),
  ('20000000-0000-0000-0000-000000000071'::uuid, '10000000-0000-0000-0000-000000000070'::uuid, 'Yala National Park Safari', 'WILDLIFE', '🐆', '/images/attractions/yala-safari.jpg', 'Open-top 4x4 leopard safari.', 40.00, 20.00, 25.00, 12.50, 3.00, 15.00,
   '[{"id": "yala-half-dawn", "name": "Dawn Safari (Block 1)", "duration_hours": 4.5, "time_slots": ["DAWN_0530"], "price_addon_adult_usd": 55.00, "price_addon_child_usd": 27.50, "inclusions": ["Custom Safari Jeep", "Park Tracker", "Binoculars"]},
     {"id": "yala-full-day", "name": "Full-Day Leopard Quest", "duration_hours": 10.0, "time_slots": ["FULL_DAY_0530"], "price_addon_adult_usd": 110.00, "price_addon_child_usd": 55.00, "inclusions": ["Custom Safari Jeep", "Tracker", "Bush Breakfast & Lunch"]}]'::jsonb)
ON CONFLICT (id) DO NOTHING;
