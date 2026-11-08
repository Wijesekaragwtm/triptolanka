-- Migration 011: Tours Performance Indexes & Guest Booking Nullability (PR-G7, Items D, E, F)
-- 1. Allow tours.customer_id to be nullable for unlinked guest checkouts prior to verified account linking
ALTER TABLE public.tours ALTER COLUMN customer_id DROP NOT NULL;

-- 2. Performance indexes for traveler bookings queries (customer_id, status, start_date)
CREATE INDEX IF NOT EXISTS idx_tours_customer_status_date ON public.tours(customer_id, status, start_date);
CREATE INDEX IF NOT EXISTS idx_tours_status_start_date ON public.tours(status, start_date);

-- 3. Policy update for guest checkout insertions
DROP POLICY IF EXISTS tours_guest_insert ON public.tours;
CREATE POLICY tours_guest_insert ON public.tours FOR INSERT WITH CHECK (
  (customer_id IS NULL) OR (customer_id = auth_uid())
);
