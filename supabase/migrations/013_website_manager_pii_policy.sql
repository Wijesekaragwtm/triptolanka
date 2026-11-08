-- Migration 013: Website Manager PII Policy Configuration in app_settings (Section 3.1 & Blueprint §4.11)
-- Stores the active PII projection setting for WEBSITE_MANAGER:
-- - 'OPERATIONAL_COORDINATION': Full lead traveler name + WhatsApp phone visible for airport dispatch; email, passport, and profit margin stripped.
-- - 'STRICT_ANONYMIZED': First name only, phone and email stripped.
-- Governed by RLS admin_exclusive_settings (ADMIN write only, audit logged).

INSERT INTO public.app_settings (key, value, description)
VALUES (
  'website_manager_pii_policy',
  '"OPERATIONAL_COORDINATION"'::jsonb,
  'Controls PII projection for WEBSITE_MANAGER: OPERATIONAL_COORDINATION (lead name & phone visible) or STRICT_ANONYMIZED (first name only, phone stripped)'
)
ON CONFLICT (key) DO NOTHING;
