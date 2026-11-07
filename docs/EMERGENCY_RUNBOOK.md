# Emergency Runbook: Authenticator Recovery & Staff MFA Reset

**Target Audience:** System Owner / Primary Administrator  
**Classification:** Operational Security Runbook (SEC-08, OSC-2)

> [!WARNING]
> This runbook is strictly for emergency recovery when the primary administrator or staff member loses access to their TOTP authenticator device, loses their single-use backup recovery codes, or suspects session compromise.
> 
> Never use hardcoded emails or phones in production scripts. Always substitute `<OWNER_EMAIL>` and `<OWNER_PHONE>` with the authoritative identity.

---

## 1. Prerequisites & Out-of-Band Identity Verification

Before initiating an administrative credential reset:
1. Verify the identity of the requester out-of-band (e.g. direct voice confirmation with the verified owner phone `<OWNER_PHONE>`).
2. Log into the hosting platform (Netlify / Supabase) using your secure owner credentials.
3. Access the Supabase SQL Editor for the production database project.

---

## 2. Step 1: Reset Password in Supabase Auth

If the account password is unknown, compromised, or reset is required:

1. In Supabase Dashboard: Navigate to **Authentication** > **Users**.
2. Search for `<OWNER_EMAIL>`.
3. Click **...** > **Send Password Reset** (or **Reset Password** to set `<NEW_TEMPORARY_PASSWORD>` directly via the Admin API).
4. Alternatively, execute via Supabase Service Role API:
```bash
curl -X PUT "https://<PROJECT-REF>.supabase.co/auth/v1/admin/users/<USER-UUID>" \
  -H "apikey: <SUPABASE_SERVICE_ROLE_KEY>" \
  -H "Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "<NEW_TEMPORARY_PASSWORD>"
  }'
```

---

## 3. Step 2: Emergency Database Reset & Session Revocation

Run the following SQL snippet in the **Supabase SQL Editor**:

```sql
BEGIN;

-- 1. Invalidate all active sessions immediately by bumping session_version
-- 2. Clear corrupted/lost TOTP secret and recovery codes
-- 3. Reset mfa_enabled to false so the next login initiates mandatory enrollment
UPDATE public.users
SET
  mfa_enabled = false,
  totp_secret_encrypted = NULL,
  recovery_codes_hash = NULL,
  session_version = COALESCE(session_version, 1) + 1,
  updated_at = timezone('utc'::text, now())
WHERE email = lower(trim('<OWNER_EMAIL>'))
  AND role IN ('ADMIN', 'WEBSITE_MANAGER');

-- Record forensic audit log entry (append-only)
INSERT INTO public.audit_logs (
  user_id,
  action,
  entity,
  entity_id,
  details
)
SELECT
  id,
  'EMERGENCY_MFA_RESET',
  'users',
  id::text,
  jsonb_build_object(
    'target_email', '<OWNER_EMAIL>',
    'reason', 'Owner emergency authenticator reset',
    'timestamp', timezone('utc'::text, now())
  )
FROM public.users
WHERE email = lower(trim('<OWNER_EMAIL>'));

COMMIT;
```

---

## 4. Step 3: Immediate Re-Enrollment (URGENT)

> [!CAUTION]
> **DO NOT DELAY:** Once the reset SQL executes, the account is in a temporary un-enrolled state. The owner MUST log in immediately to complete MFA re-enrollment before any other activity.

1. Navigate to `https://<YOUR_SITE_URL>/auth/sign-in`.
2. Enter `<OWNER_EMAIL>` and the updated password.
3. Because `mfa_enabled` is `false`, the platform automatically triggers the staff pre-enrollment challenge:
   - A 6-digit verification code is instantly dispatched via email to `<OWNER_EMAIL>` (and SMS to `<OWNER_PHONE>` if configured).
   - Enter the code to receive a 15-minute enrollment session token.
4. Scan the presented QR code with your authenticator application (Google Authenticator, Apple Passwords, 1Password).
5. Enter the 6-digit TOTP code shown on the app.
6. **Save all 8 backup recovery codes** in a secure password manager or offline safe.
7. Confirm that you are redirected to the `/admin` dashboard.

---

## 5. Post-Recovery Verification Checklist

- [ ] Confirm previous sessions are terminated (`session_version` bumped).
- [ ] Verify test login requires the new TOTP code.
- [ ] Confirm emergency reset entry is logged in `audit_logs`.
- [ ] Verify no alerts remain in `payment_mismatch_alerts`.
