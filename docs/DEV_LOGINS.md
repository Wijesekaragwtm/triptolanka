# Seeded Development Accounts & Isolation Reference

> [!IMPORTANT]
> All development and test accounts strictly use the RFC 2606 reserved domain `@example.com`. No operational, partner, or real domain addresses (`@pearlians.com`, `@heritance.lk`, etc.) exist in development seeds.

---

## 1. Seeded Development Accounts Matrix

These accounts are seeded exclusively in local development and test environments (`NODE_ENV !== "production"`). They do not exist in the production database and cannot be used in production or staging.

| Role | Email | Display Name | Associated Identifiers / Metadata | MFA Status |
| :--- | :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@example.com` | Nalin Perera (Admin) | System Administrator | TOTP Required |
| **`WEBSITE_MANAGER`** | `ops@example.com` | Dilani Silva (Website Manager) | Catalog & Operations Staff | TOTP Required |
| **`HOTEL_OWNER`** | `hotel.partner@example.com` | Heritance Kandalama Partner | `linkedHotelId: hotel-sigiriya-001` | Password / Magic Link |
| **`VEHICLE_OWNER`** | `chaminda.chauffeur@example.com` | Chaminda Silva | `linkedVehicleId: veh-van-001` | Password / Magic Link |
| **`INFLUENCER`** | `sarah.creator@example.com` | Sarah Jenkins | `linkedInfluencerId: inf-ceylon-01` | Password / Magic Link |
| **`CUSTOMER`** | `test.traveler@example.com` | Test Traveler | Customer / Explorer | Password / Magic Link |

---

## 2. Credential Resolution & E2E Testing Mechanics

### Password & TOTP Secret Acquisition
1. **Password Resolution**:
   - In non-production (`NODE_ENV !== "production"`), credential verification in `src/lib/auth/user-resolver.ts` reads the expected dev password from the server environment variable `process.env.DEV_TEST_PASSWORD`.
   - If `DEV_TEST_PASSWORD` is unset, authentication fails closed with `DEV_TEST_PASSWORD_NOT_CONFIGURED`.
   - In automated unit tests (`tests/unit/*`), tests inject a synthetic test password into `process.env.DEV_TEST_PASSWORD`.
2. **TOTP MFA Secret Resolution**:
   - In non-production, TOTP verification in `src/lib/auth/user-resolver.ts` reads the fallback TOTP seed secret from `process.env.DEV_TEST_TOTP_SECRET`.
   - If unset, TOTP generation and validation fail closed.
3. **E2E Test Session Provisioning**:
   - Playwright browser tests (`tests/e2e/navigation-proof.spec.ts`) authenticate using the local dev-session endpoint (`POST /api/auth/session` with `mode: "DEV_ROLE"`).

---

## 3. Proof of Staging & Production Isolation

The test suite and dev credentials physically cannot execute against staging or production environments due to the following defense-in-depth controls:

1. **`DEV_SEEDED_USERS` Disabled in Production**:
   In `src/lib/auth/user-resolver.ts`:
   ```typescript
   export const DEV_SEEDED_USERS: Record<string, ResolvedUserRecord> =
     process.env.NODE_ENV !== "production" ? createSeededDevUsers() : {};
   ```
   Under `NODE_ENV === "production"`, `DEV_SEEDED_USERS` is guaranteed to be an empty object `{}`.

2. **Hard Database Requirement in Production**:
   In `src/lib/auth/user-resolver.ts` (`verifyUserCredentials`):
   ```typescript
   if (process.env.NODE_ENV !== "production") {
     // non-production dev fallback
   }
   return { valid: false, user: null, error: "PRODUCTION_DATABASE_REQUIRED" };
   ```
   In production, any request attempting dev credential verification immediately fails closed with `PRODUCTION_DATABASE_REQUIRED`. All authentication must originate from verified PostgreSQL / Supabase Auth records.

3. **`DEV_ROLE` & `MAGIC_LINK` Blocked in Production**:
   In `src/app/api/auth/session/route.ts`:
   ```typescript
   if (data.mode === "DEV_ROLE" || data.mode === "MAGIC_LINK") {
     if (process.env.NODE_ENV === "production") {
       return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
     }
   }
   ```
   The endpoint returns HTTP 404 in production, preventing any synthetic session generation.

4. **Mock Email Adapter In-Memory Isolation**:
   In `src/lib/notifications/email.ts`:
   - `ConsoleMockEmailAdapter` has no network socket, SMTP transport, or HTTP API client; messages are pushed strictly to an in-memory array `sentMessages: EmailMessage[]`.
   - In production (`NODE_ENV === "production"`), `getEmailAdapter()` explicitly throws `FATAL SECURITY VIOLATION (SYS-11): Mock email adapter is strictly forbidden in production. Configure RESEND_API_KEY.`
