# TRIPTOLANKA OPERATIONAL RUNBOOK

Procedures for incidents, secret rotation, system maintenance, and data management.

---

## 1. Local Persistence Fallback Security Invariant
- **Rule:** The deterministic local persistence fallback (`localStorage` + `sessionStorage`) is strictly permitted ONLY during offline local development when `NODE_ENV !== 'production'` and cloud environment variables are absent.
- **Enforcement:** If `NODE_ENV === 'production'` and any code or environment configuration attempts to activate local persistence fallback, application boot and build fail immediately.

## 2. Emergency Escalations & Mid-Tour SOS
- **Tourist Police:** Call 1912.
- **Suwa Seriya Ambulance:** Call 1990.
- When an SOS alert triggers, GPS coordinates and customer profile are dispatched via high-priority notification to ADMIN and assigned chauffeur.

## 3. Webhook Integrity & Replay Mitigation
- All incoming PayHere and Stripe webhooks must verify HMAC signatures against the raw payload body.
- Duplicates are stopped via unique constraints on `processed_webhook_events(provider, event_id)`.
- If signature check fails, respond with HTTP 400/401 and log security event.

## 4. Secret Rotation Procedure
1. Generate new secret key in hosting/Supabase vault.
2. For QR codes (`QR_HMAC_SECRET_V1`), retain backward verification keys (`QR_HMAC_SECRET_V0`) during rotation window.
3. Update server environment variables and verify zero decryption errors.

