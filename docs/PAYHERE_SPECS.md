# PayHere Gateway Integration Specifications & Verification

**Target:** Pearlians DMC ERP Payment Processing  
**Contract Currency:** USD  
**Payment Currencies:** USD, LKR  
**Status:** SPEC §6.2 & §12 Verified  

---

## 1. Official Documentation Reference

| Resource | Official URL | Verified Date | Status |
|---|---|---|---|
| **PayHere Developer Portal** | https://developer.payhere.lk | 2026-11-06 | VERIFIED |
| **Checkout API Reference** | https://developer.payhere.lk/docs/checkout-api | 2026-11-06 | VERIFIED |
| **Testing & Test Cards** | https://developer.payhere.lk/docs/testing-and-troubleshooting | 2026-11-06 | VERIFIED |
| **IPN Webhook Specification** | https://developer.payhere.lk/docs/ipn | 2026-11-06 | VERIFIED |
| **Production Merchant Credentials** | Merchant Portal (Account Settings) | Pending Owner | `NEEDS OWNER INPUT` |

---

## 2. Sandbox Testing Parameters

- **Public Testing Merchant ID:** `1211149` (PayHere default sandbox)
- **Test Visa Card:** `4111 1111 1111 1111` (Expiry: any future MM/YY, CVV: `123`)
- **Test Mastercard:** `5123 4567 8901 2345` (Expiry: any future MM/YY, CVV: `123`)
- **3D-Secure Test OTP:** `123456`
- **Simulation Fixture:** In non-production environments, `/api/checkout` generates signed fixtures via `createSignedPayHereSandboxFixture` for local E2E simulation.

---

## 3. Domain Whitelisting & `notify_url` Requirements

1. **Domain Whitelisting:**
   - PayHere blocks checkout requests originating from unlisted domains with error `Domain not authorized (403)`.
   - The owner must log in to the **PayHere Merchant Portal** > **Domains & Credentials** and add:
     - `https://pearlians.netlify.app`
     - `https://pearlians.com`
2. **`notify_url` (IPN Callback):**
   - Must be an absolute, publicly accessible HTTPS URL (e.g. `https://pearlians.com/api/webhooks/payhere`).
   - PayHere sends server-to-server POST requests containing `md5sig`, `status_code`, `payhere_amount`, `payhere_currency`, `order_id`, and `payment_id`.

---

## 4. Why Localhost Cannot Receive PayHere IPN

- **Network Routing Limitation:** PayHere's payment gateway servers run in a public cloud data center. They have no route into local development machines or private network addresses (`http://localhost:3000` or `http://127.0.0.1:3000`).
- **Public HTTPS Requirement:** PayHere's IPN dispatcher strictly requires an open, publicly resolvable HTTPS endpoint.
- **Local Development Workarounds:**
  1. **Tunneling:** Use `ngrok http 3000` or `cloudflared tunnel --url http://localhost:3000` and pass the temporary public HTTPS URL as the `notify_url`.
  2. **Automated Test Fixtures:** Use unit and integration tests (`tests/unit/payhere_webhook.test.ts`) which test the full endpoint logic against cryptographic test vectors.

---

## 5. Owner Production Credentials Checklist (`NEEDS OWNER INPUT`)

Before switching `PAYHERE_MODE=live` in production:
- [ ] Owner creates verified PayHere Business Account.
- [ ] Owner retrieves Live Merchant ID and Live Merchant Secret from portal.
- [ ] Configure `PAYHERE_MERCHANT_ID` in Netlify production environment variables.
- [ ] Configure `PAYHERE_MERCHANT_SECRET` in Netlify production environment variables (marked as sensitive).
- [ ] Set `PAYHERE_MODE=live`.
- [ ] Verify `https://pearlians.com` is added to domain whitelist.
