# PayHere Gateway Integration Specifications & Verification Status

**Target:** Pearlians DMC ERP Payment Processing  
**Contract Currency:** USD  
**Payment Currencies:** USD, LKR  

---

## 1. Documentation & Specification Status Ledger

| Item / Parameter | Value / Specification | Verification Method | Status |
|---|---|---|---|
| **Checkout Hash Formula** | `strtoupper(md5(merchant_id + order_id + amount_formatted + currency + strtoupper(md5(merchant_secret))))` | THE SPEC §6.2 & PayHere Checkout API summary via web search (2026-11-07); unit tested in `tests/unit/payhere_webhook.test.ts` | `LIKELY` (Upstream formula) / `VERIFIED` (Our code matches formula) |
| **IPN Notification `md5sig` Formula** | `strtoupper(md5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + strtoupper(md5(merchant_secret))))` | THE SPEC §6.2 & PayHere IPN documentation summary via web search (2026-11-07); unit tested in `tests/unit/payhere_webhook.test.ts` | `LIKELY` (Upstream formula) / `VERIFIED` (Our code matches formula) |
| **IPN Retry Schedule / Trigger Behavior** | PayHere retries non-2xx responses; exact backoff schedule not confirmed directly from PayHere portal | Inferred from standard gateway behavior; owner must confirm exact PayHere retry intervals in Merchant Portal if required | `NEEDS OWNER INPUT` |
| **Sandbox Merchant ID (`1211149`)** | Account-specific Merchant ID from PayHere Sandbox portal | Cannot be verified without owner's PayHere Sandbox account login | `NEEDS OWNER INPUT` |
| **Sandbox Test Card Numbers & 3DS OTP** | PayHere documentation search returned Visa `4916217501611292`, MasterCard `5307732125531191`, AMEX `346781005510225`; exact 3DS OTP screen behavior in owner's sandbox | Web search summary on 2026-11-07; requires owner confirmation in live/sandbox portal | `NEEDS OWNER INPUT` |
| **Domain Whitelisting Requirement** | Both Sandbox and Live modes require registering the app domain under *Integrations* in the PayHere portal to generate the domain-specific `Merchant Secret` | Web search summary on 2026-11-07; owner must whitelist `pearlians.netlify.app` / `pearlians.com` in PayHere portal | `NEEDS OWNER INPUT` |
| **Production Merchant Credentials** | `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET` | Must be retrieved by owner from PayHere Merchant Portal | `NEEDS OWNER INPUT` |

---

## 2. Why Localhost Cannot Receive PayHere IPN (`VERIFIED` Network Principle)

- **Network Routing:** PayHere's payment gateway servers run on the public internet and cannot route HTTP POST requests to private loopback addresses (`http://localhost:3000` or `http://127.0.0.1:3000`).
- **Local Testing Options:**
  1. **Public Tunneling:** Expose port 3000 via `ngrok http 3000` or `cloudflared tunnel --url http://localhost:3000`, whitelist the tunnel domain in the PayHere Sandbox portal, and set `notify_url` to `https://<tunnel-domain>/api/webhooks/payhere`.
  2. **Deterministic Signed Fixtures:** In non-production (`NODE_ENV !== "production"`), `/api/checkout` generates a cryptographically signed IPN fixture (`createSignedPayHereSandboxFixture`) using the active `PAYHERE_MERCHANT_SECRET` so automated E2E and unit tests exercise the exact signature and minor-unit verification path locally.

---

## 3. Owner Production Checklist (`NEEDS OWNER INPUT`)

Before setting `PAYHERE_MODE=live` in Netlify:
- [ ] Log in to the PayHere Merchant Portal (Sandbox and Live) and confirm the exact `Merchant ID` and domain-bound `Merchant Secret`.
- [ ] Register `https://pearlians.netlify.app` and `https://pearlians.com` under **Integrations** in the PayHere portal.
- [ ] Set `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, and `PAYHERE_MODE` in Netlify Environment Variables.
- [ ] Perform one end-to-end sandbox card transaction on the deployed preview URL to confirm PayHere's live IPN reaches `/api/webhooks/payhere`.
