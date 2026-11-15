# TRIPTOLANKA OPEN QUESTIONS & ASSUMPTIONS

Every item below has a safe default implemented as an admin setting or code parameter. When owner decisions arrive, update the status and record the change in `docs/DECISIONS.md`.

| # | Item | Default Used | Status | Owner Action / Notes |
|---|---|---|---|---|
| 1 | Rounding of FinalTourTotal and AmountDueNow | Round half up to whole USD | RESOLVED | Confirmed by owner (DEC-002). |
| 2 | Split billing threshold | Equals AmountDueNow of chosen plan | ASSUMPTION | Confirmed in Blueprint §4.2. |
| 3 | Hold durations | 15 min card, 24 h split, 72 h wire | ASSUMPTION | Editable in `app_settings`. |
| 4 | Balance due date and overdue behavior | 30 days before start; alerts only, no auto-cancel | ASSUMPTION | Editable in `app_settings`. |
| 5 | Partner payout model | `commission_percent` per partner, no default | ASSUMPTION | Set by ADMIN during partner linking. |
| 6 | Tax rates, inclusive or exclusive, entity and tax numbers | None hard-coded, managed in `tax_rules` | NEEDS OWNER INPUT | Provide legal tax numbers and rate with accountant. |
| 7 | Stripe eligibility for owner business | Feature flag off (`FEATURE_STRIPE_ENABLED=false`) | NEEDS OWNER INPUT | Enable once Stripe account confirmed. |
| 8 | WhatsApp Business API account & approved OTP template | Development mock adapter | NEEDS OWNER INPUT | Register and approve template in Meta portal. |
| 9 | FX rate provider and margin | Mock/Frankfurter API with 0% margin default | ASSUMPTION | Configure API key in production. |
| 10 | Map tile provider | Vector tile provider (MapLibre GL JS compatible) | NEEDS OWNER INPUT | Supply API key for production tiles. |
| 11 | Hosting and database region | Vercel + Supabase Singapore (ap-southeast-1) | ASSUMPTION | Optimal for Sri Lanka and major tourist origins. |
| 12 | Passport retention | 30 days after trip end, then purge | ASSUMPTION | Scheduled purge job runs daily. |
| 13 | Referral rules | Min spend $500; referrer paid after friend's tour completes; 12 mo credit expiry | ASSUMPTION | Editable in `app_settings`. |
| 14 | Tip fee policy | Platform absorbs gateway fee | ASSUMPTION | 100% tip goes to chauffeur ledger. |
| 15 | Partner payout hold | 3 days after tour completion | ASSUMPTION | Editable in `app_settings`. |
| 16 | Auto-refund when paid but unavailable | After 24 hours of unresolved conflict | ASSUMPTION | Editable in `app_settings`. |
| 17 | Languages at launch | English only; structured for `next-intl` | ASSUMPTION | Additional languages added in future phases. |
| 18 | Infants defined as under 6 | Under 6.00 years | RESOLVED | Matches The Spec §5.1. |
| 19 | Seasonal multiplier scope | Multiplies room nightly rate (and vehicle rates if VEHICLE rule exists) | ASSUMPTION | Confirmed in Blueprint §4.5. |
| 20 | Promo percent base and min spend check | Percent applies post-discount; min spend tested against GrossSubtotal | ASSUMPTION | Confirmed in Blueprint §4.5. |
| 21 | Gateway fee in refunds | Customer refund is calculated from amount paid | ASSUMPTION | Confirmed in Blueprint §4.4. |
| 22 | Brand assets | Stylized placeholder pearl-route motif | NEEDS OWNER INPUT | Supply official brand assets when available. |
| 23 | Legal entity, address, registration numbers | Placeholders | NEEDS OWNER INPUT | Supply legal DMC company details. |
| 24 | Can unauthenticated QR scanners see full status? | No, minimal verification view only | RESOLVED | Confirmed in Blueprint §5.5 security refinement. |
| 25 | OSRM server for production | Configurable via `OSRM_BASE_URL` | ASSUMPTION | Development uses public demo; production uses self-hosted/dedicated instance. |
| 26 | Domain and email sending domain | triptolanka.lk | NEEDS OWNER INPUT | Configure DNS records (SPF, DKIM, DMARC). |
| 27 | Hotel tier default recommendations per destination | Boutique Luxury by default with 1-tap accept | RESOLVED | Implemented in Step 4 Stay & Ride (DEC-008). |
| 28 | Default vehicle recommendation logic | Dynamic sizing by passenger party size | RESOLVED | Zero hardcoding; fully dynamic via DEC-007. |
| 29 | Vector tile server for MapLibre dark & light themes | CARTO Voyager (light) / Dark Matter (dark) | ASSUMPTION | Requires zero API key for open tiles; switchable to Stadia/Mapbox via env. |
| 30 | Production SMS fallback provider | Twilio with Sri Lanka Dialog/Mobitel routing | ASSUMPTION | Configurable via `SMS_GATEWAY_PROVIDER`. |
| 31 | Unauthenticated draft link retention | 30 days stored in Redis / DB | ASSUMPTION | Prevents database bloat while keeping links functional. |
| 32 | Chauffeur payout timeline and commission split rules | 85% net to vehicle partner, 100% tips | ASSUMPTION | Verified in Spec §8.5 and settlement engine. |
