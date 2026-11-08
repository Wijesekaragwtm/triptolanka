-- Migration 012: Strict Customer Insert RLS Hardening (User Review Fix 5)
-- Prevents authenticated customers from inserting rows with customer_id IS NULL.
-- Guest bookings (customer_id IS NULL) must only be created via the privileged server-side service role path (bypassing RLS).
-- Authenticated customers can insert rows ONLY where customer_id strictly matches their own auth_uid().

DROP POLICY IF EXISTS tours_guest_insert ON public.tours;
DROP POLICY IF EXISTS tours_customer_insert ON public.tours;

CREATE POLICY tours_customer_insert ON public.tours FOR INSERT WITH CHECK (
  customer_id IS NOT NULL AND customer_id = auth_uid()
);
