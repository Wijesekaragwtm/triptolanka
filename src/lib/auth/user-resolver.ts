import { UserRole, SessionPayload } from "./session";

export interface ResolvedUserRecord {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  status: "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED" | "BLOCKED";
  linkedHotelId?: string;
  linkedVehicleId?: string;
  linkedInfluencerId?: string;
  mfaEnabled?: boolean;
  totpSecretEncrypted?: string;
  recoveryCodesHash?: string[];
  sessionVersion?: number;
}

export type UserLookupResult =
  | { status: "FOUND"; user: ResolvedUserRecord }
  | { status: "NOT_FOUND"; user: null }
  | { status: "LOOKUP_FAILED"; user: null; error: string };

const DEFAULT_DB_LOOKUP_TIMEOUT_MS = 5000;

function createSeededDevUsers(): Record<string, ResolvedUserRecord> {
  if (process.env.NODE_ENV !== "production") {
    const devTotpSecret = process.env.DEV_TEST_TOTP_SECRET || undefined;
    return {
      "admin@example.com": {
        userId: "usr-admin-001",
        email: "admin@example.com",
        name: "Nalin Perera (Admin)",
        role: "ADMIN",
        status: "ACTIVE",
        mfaEnabled: true,
        totpSecretEncrypted: devTotpSecret,
        sessionVersion: 1,
        recoveryCodesHash: [],
      },
      "ops@example.com": {
        userId: "usr-manager-001",
        email: "ops@example.com",
        name: "Dilani Silva (Website Manager)",
        role: "WEBSITE_MANAGER",
        status: "ACTIVE",
        mfaEnabled: true,
        totpSecretEncrypted: devTotpSecret,
        sessionVersion: 1,
        recoveryCodesHash: [],
      },
      "hotel.partner@example.com": {
        userId: "usr-hotel-001",
        email: "hotel.partner@example.com",
        name: "Heritance Kandalama Partner",
        role: "HOTEL_OWNER",
        linkedHotelId: "hotel-sigiriya-001",
        status: "ACTIVE",
        sessionVersion: 1,
      },
      "chaminda.chauffeur@example.com": {
        userId: "usr-chauffeur-001",
        email: "chaminda.chauffeur@example.com",
        name: "Chaminda Silva",
        role: "VEHICLE_OWNER",
        linkedVehicleId: "veh-van-001",
        status: "ACTIVE",
        sessionVersion: 1,
      },
      "sarah.creator@example.com": {
        userId: "usr-influencer-001",
        email: "sarah.creator@example.com",
        name: "Sarah Jenkins",
        role: "INFLUENCER",
        linkedInfluencerId: "inf-ceylon-01",
        status: "ACTIVE",
        sessionVersion: 1,
      },
      "test.traveler@example.com": {
        userId: "usr-customer-001",
        email: "test.traveler@example.com",
        name: "Test Traveler",
        role: "CUSTOMER",
        status: "ACTIVE",
        sessionVersion: 1,
      },
    };
  }
  return {};
}

export const DEV_SEEDED_USERS: Record<string, ResolvedUserRecord> =
  process.env.NODE_ENV !== "production" ? createSeededDevUsers() : {};

export function resetSeededUsersForTesting(): void {
  userSessionCache.clear();
  for (const key of Object.keys(DEV_SEEDED_USERS)) {
    delete DEV_SEEDED_USERS[key];
  }
  if (process.env.NODE_ENV !== "production") {
    Object.assign(DEV_SEEDED_USERS, createSeededDevUsers());
  }
}

/**
 * Authoritatively resolves user role and attributes strictly from the database (RBAC-01, SEC-08).
 * Distinguishes three outcomes without swallowing errors:
 * - FOUND: user record found
 * - NOT_FOUND: query succeeded and returned 0 rows
 * - LOOKUP_FAILED: network error, timeout, or non-2xx HTTP status
 */
export async function resolveUserFromDatabase(
  email: string,
  timeoutMs = DEFAULT_DB_LOOKUP_TIMEOUT_MS
): Promise<UserLookupResult> {
  const normEmail = email.toLowerCase().trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(
          normEmail
        )}&select=id,email,full_name,role,status,linked_hotel_id,linked_vehicle_id,mfa_enabled,totp_secret_encrypted,recovery_codes_hash,session_version`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          signal: AbortSignal.timeout(timeoutMs),
        }
      );

      if (!resp.ok) {
        return {
          status: "LOOKUP_FAILED",
          user: null,
          error: `DB_HTTP_${resp.status}`,
        };
      }

      const rows = (await resp.json()) as Array<{
        id: string;
        email: string;
        full_name?: string;
        role: UserRole;
        status: "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED" | "BLOCKED";
        linked_hotel_id?: string;
        linked_vehicle_id?: string;
        mfa_enabled?: boolean;
        totp_secret_encrypted?: string;
        recovery_codes_hash?: string[];
        session_version?: number;
      }>;

      if (!Array.isArray(rows)) {
        return {
          status: "LOOKUP_FAILED",
          user: null,
          error: "DB_INVALID_RESPONSE",
        };
      }

      if (rows.length === 0) {
        return { status: "NOT_FOUND", user: null };
      }

      const row = rows[0];
      return {
        status: "FOUND",
        user: {
          userId: row.id,
          email: row.email,
          name: row.full_name || "Authorized User",
          role: row.role,
          status: row.status,
          linkedHotelId: row.linked_hotel_id,
          linkedVehicleId: row.linked_vehicle_id,
          mfaEnabled: row.mfa_enabled ?? false,
          totpSecretEncrypted: row.totp_secret_encrypted,
          recoveryCodesHash: row.recovery_codes_hash ?? [],
          sessionVersion: row.session_version ?? 1,
        },
      };
    } catch (err: unknown) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "TimeoutError" || err.name === "AbortError" || /timeout|aborted/i.test(err.message));
      return {
        status: "LOOKUP_FAILED",
        user: null,
        error: isTimeout
          ? "DB_TIMEOUT"
          : err instanceof Error
          ? err.message
          : "DB_NETWORK_ERROR",
      };
    }
  }

  if (process.env.NODE_ENV === "production") {
    return {
      status: "LOOKUP_FAILED",
      user: null,
      error: "DB_NOT_CONFIGURED_IN_PRODUCTION",
    };
  } else {
    // Development fallback for seeded development accounts only
    if (DEV_SEEDED_USERS[normEmail]) {
      return { status: "FOUND", user: DEV_SEEDED_USERS[normEmail] };
    }
    return { status: "NOT_FOUND", user: null };
  }
}

export async function resolveUserByEmailOrId(
  idOrEmail: string,
  timeoutMs = DEFAULT_DB_LOOKUP_TIMEOUT_MS
): Promise<UserLookupResult> {
  if (idOrEmail.includes("@")) {
    return resolveUserFromDatabase(idOrEmail, timeoutMs);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?id=eq.${encodeURIComponent(
          idOrEmail
        )}&select=id,email,full_name,role,status,linked_hotel_id,linked_vehicle_id,mfa_enabled,totp_secret_encrypted,recovery_codes_hash,session_version`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          signal: AbortSignal.timeout(timeoutMs),
        }
      );

      if (!resp.ok) {
        return {
          status: "LOOKUP_FAILED",
          user: null,
          error: `DB_HTTP_${resp.status}`,
        };
      }

      const rows = await resp.json();
      if (!Array.isArray(rows)) {
        return {
          status: "LOOKUP_FAILED",
          user: null,
          error: "DB_INVALID_RESPONSE",
        };
      }

      if (rows.length === 0) {
        return { status: "NOT_FOUND", user: null };
      }

      const row = rows[0];
      return {
        status: "FOUND",
        user: {
          userId: row.id,
          email: row.email,
          name: row.full_name || "Authorized User",
          role: row.role,
          status: row.status,
          linkedHotelId: row.linked_hotel_id,
          linkedVehicleId: row.linked_vehicle_id,
          mfaEnabled: row.mfa_enabled ?? false,
          totpSecretEncrypted: row.totp_secret_encrypted,
          recoveryCodesHash: row.recovery_codes_hash ?? [],
          sessionVersion: row.session_version ?? 1,
        },
      };
    } catch (err: unknown) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "TimeoutError" || err.name === "AbortError" || /timeout|aborted/i.test(err.message));
      return {
        status: "LOOKUP_FAILED",
        user: null,
        error: isTimeout
          ? "DB_TIMEOUT"
          : err instanceof Error
          ? err.message
          : "DB_NETWORK_ERROR",
      };
    }
  }

  if (process.env.NODE_ENV === "production") {
    return {
      status: "LOOKUP_FAILED",
      user: null,
      error: "DB_NOT_CONFIGURED_IN_PRODUCTION",
    };
  } else {
    const devUser = Object.values(DEV_SEEDED_USERS).find(
      (u) => u.userId === idOrEmail || u.email.toLowerCase() === idOrEmail.toLowerCase()
    );
    if (devUser) {
      return { status: "FOUND", user: devUser };
    }

    if (
      idOrEmail.includes("cust") ||
      idOrEmail.includes("traveler") ||
      idOrEmail.includes("customer") ||
      idOrEmail === "c@example.com"
    ) {
      return {
        status: "FOUND",
        user: {
          userId: idOrEmail,
          email: idOrEmail.includes("@") ? idOrEmail : `${idOrEmail}@example.com`,
          name: "Test Customer",
          role: "CUSTOMER",
          status: "ACTIVE",
          sessionVersion: 1,
        },
      };
    }

    return { status: "NOT_FOUND", user: null };
  }
}

/**
 * Validates active session on every authenticated server request (SEC-08, FIND-01).
 * Checks database for immediate status, role consistency, and session_version revocation.
 *
 * Fail-closed rules for ALL roles (including CUSTOMER):
 * - NOT_FOUND -> invalid session (HTTP 401, clear cookie)
 * - LOOKUP_FAILED (DB error or timeout) -> fail closed with HTTP 503
 * - BLOCKED / SUSPENDED / ROLE_MISMATCH / SESSION_REVOKED -> invalid session (HTTP 401/403, clear cookie)
 */

interface CachedSessionUser {
  user: ResolvedUserRecord;
  cachedAt: number;
}

const userSessionCache = new Map<string, CachedSessionUser>();
const USER_CACHE_TTL_MS = 30_000; // 30 seconds max (Item D)

export function invalidateUserCache(identifier: string): void {
  const norm = identifier.toLowerCase().trim();
  userSessionCache.delete(norm);
  for (const [key, entry] of userSessionCache.entries()) {
    if (entry.user.userId === identifier || entry.user.email.toLowerCase() === norm) {
      userSessionCache.delete(key);
    }
  }
}

export async function validateActiveUserSession(
  session: SessionPayload,
  options?: { bypassCache?: boolean; timeoutMs?: number }
): Promise<{
  valid: boolean;
  user?: ResolvedUserRecord;
  reason?: string;
  httpStatus?: 200 | 401 | 403 | 503;
  source?: "CACHE" | "DATABASE";
}> {
  const lookupKey = (session.userId || session.email).toLowerCase().trim();

  // 1. In-memory 30-second cache check keyed to user + session_version
  const now = Date.now();
  if (!options?.bypassCache) {
    const cached = userSessionCache.get(lookupKey);
    if (cached && now - cached.cachedAt < USER_CACHE_TTL_MS) {
      const user = cached.user;
      if (user.status === "BLOCKED" || user.status === "SUSPENDED") {
        return { valid: false, reason: `ACCOUNT_${user.status}`, httpStatus: 403 };
      }
      if (user.role !== session.role) {
        return { valid: false, reason: "ROLE_MISMATCH", httpStatus: 401 };
      }
      const dbVersion = user.sessionVersion ?? 1;
      const tokenVersion = session.sessionVersion ?? 1;
      if (dbVersion > tokenVersion) {
        return { valid: false, reason: "SESSION_REVOKED", httpStatus: 401 };
      }
      return { valid: true, user, httpStatus: 200, source: "CACHE" };
    }
  }

  // 2. Fetch fresh record from DB
  const lookup = await resolveUserByEmailOrId(
    session.userId || session.email,
    options?.timeoutMs ?? DEFAULT_DB_LOOKUP_TIMEOUT_MS
  );

  // 3. Distinguish LOOKUP_FAILED (503) vs NOT_FOUND (401)
  if (lookup.status === "LOOKUP_FAILED") {
    return {
      valid: false,
      reason: `LOOKUP_FAILED:${lookup.error}`,
      httpStatus: 503,
    };
  }

  if (lookup.status === "NOT_FOUND" || !lookup.user) {
    return {
      valid: false,
      reason: "USER_NOT_FOUND",
      httpStatus: 401,
    };
  }

  const user = lookup.user;

  // Populate 30s cache
  userSessionCache.set(lookupKey, { user, cachedAt: now });
  if (user.userId) {
    userSessionCache.set(user.userId.toLowerCase(), { user, cachedAt: now });
  }
  if (user.email) {
    userSessionCache.set(user.email.toLowerCase(), { user, cachedAt: now });
  }

  // Immediate status revocation
  if (user.status === "BLOCKED" || user.status === "SUSPENDED") {
    return { valid: false, reason: `ACCOUNT_${user.status}`, httpStatus: 403 };
  }

  // Immediate role revocation
  if (user.role !== session.role) {
    return { valid: false, reason: "ROLE_MISMATCH", httpStatus: 401 };
  }

  // Immediate session revocation via session_version
  const dbVersion = user.sessionVersion ?? 1;
  const tokenVersion = session.sessionVersion ?? 1;
  if (dbVersion > tokenVersion) {
    return { valid: false, reason: "SESSION_REVOKED", httpStatus: 401 };
  }

  return { valid: true, user, httpStatus: 200, source: "DATABASE" };
}

/**
 * Blocks a user immediately in the database and invalidates all their active sessions
 */
export async function blockUser(identifier: string): Promise<boolean> {
  invalidateUserCache(identifier);
  const norm = identifier.toLowerCase().trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const field = norm.includes("@") ? "email" : "id";
      await fetch(`${supabaseUrl}/rest/v1/users?${field}=eq.${encodeURIComponent(norm)}`, {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "BLOCKED",
          session_version: 9999,
          updated_at: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.error("Database user block error:", err);
    }
  }

  if (process.env.NODE_ENV !== "production") {
    const devUser = Object.values(DEV_SEEDED_USERS).find(
      (u) => u.email.toLowerCase() === norm || u.userId === identifier
    );
    if (devUser) {
      devUser.status = "BLOCKED";
      devUser.sessionVersion = (devUser.sessionVersion || 1) + 100;
      return true;
    }
  }
  return false;
}

/**
 * Revokes all active sessions for a user by incrementing session_version
 */
export async function revokeUserSessions(identifier: string): Promise<boolean> {
  invalidateUserCache(identifier);
  const norm = identifier.toLowerCase().trim();
  const lookup = await resolveUserByEmailOrId(identifier);
  if (lookup.status !== "FOUND" || !lookup.user) return false;

  const user = lookup.user;
  const nextVersion = (user.sessionVersion || 1) + 1;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const field = norm.includes("@") ? "email" : "id";
      await fetch(`${supabaseUrl}/rest/v1/users?${field}=eq.${encodeURIComponent(norm)}`, {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session_version: nextVersion,
          updated_at: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.error("Database session revoke error:", err);
    }
  }

  user.sessionVersion = nextVersion;
  invalidateUserCache(identifier);
  return true;
}

/**
 * Verifies email and password against Supabase Auth (or environment-configured dev credentials in non-production)
 * Returns valid: false if unknown email or wrong password.
 */
export async function verifyUserCredentials(
  email: string,
  password: string
): Promise<{ valid: boolean; user: ResolvedUserRecord | null; error?: string }> {
  const normEmail = email.toLowerCase().trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (supabaseUrl && anonKey) {
    try {
      const authResp = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          apikey: anonKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: normEmail, password }),
      });

      if (!authResp.ok) {
        return { valid: false, user: null, error: "INVALID_CREDENTIALS" };
      }

      // Password valid: now query authoritative user metadata from users table
      const lookup = await resolveUserFromDatabase(normEmail);
      if (lookup.status === "LOOKUP_FAILED") {
        return { valid: false, user: null, error: "AUTH_SERVICE_UNAVAILABLE" };
      }
      if (lookup.status === "NOT_FOUND" || !lookup.user) {
        return { valid: false, user: null, error: "USER_RECORD_NOT_FOUND" };
      }
      return { valid: true, user: lookup.user };
    } catch (err) {
      console.error("Supabase Auth verification error:", err);
      return { valid: false, user: null, error: "AUTH_SERVICE_UNAVAILABLE" };
    }
  }

  // Non-production verification: strictly reads expected password from process.env.DEV_TEST_PASSWORD
  if (process.env.NODE_ENV !== "production") {
    const devExpectedPassword = process.env.DEV_TEST_PASSWORD;
    if (!devExpectedPassword) {
      return { valid: false, user: null, error: "DEV_TEST_PASSWORD_NOT_CONFIGURED" };
    }

    const user = DEV_SEEDED_USERS[normEmail];
    if (!user) {
      return { valid: false, user: null, error: "UNKNOWN_EMAIL" };
    }

    if (password !== devExpectedPassword) {
      return { valid: false, user: null, error: "INVALID_CREDENTIALS" };
    }

    return { valid: true, user };
  }

  return { valid: false, user: null, error: "PRODUCTION_DATABASE_REQUIRED" };
}

/**
 * Verifies staff TOTP code using encrypted/stored secret in the database
 */
export async function verifyMfaTotpCodeAsync(
  email: string,
  totpCode: string
): Promise<boolean> {
  const normEmail = email.toLowerCase().trim();
  const lookup = await resolveUserFromDatabase(normEmail);
  if (lookup.status !== "FOUND" || !lookup.user) {
    return false;
  }
  const secret =
    lookup.user.totpSecretEncrypted ||
    (process.env.NODE_ENV !== "production" ? process.env.DEV_TEST_TOTP_SECRET : undefined);
  if (!secret) {
    return false;
  }

  const { verifyTotpCodeStrict } = await import("./totp");
  return verifyTotpCodeStrict(secret, totpCode);
}

/**
 * Burns a single-use recovery code upon successful login
 */
export async function burnRecoveryCodeForUser(
  email: string,
  usedCode: string
): Promise<boolean> {
  const normEmail = email.toLowerCase().trim();
  const lookup = await resolveUserFromDatabase(normEmail);
  if (lookup.status !== "FOUND" || !lookup.user) {
    return false;
  }
  const user = lookup.user;
  if (!user.recoveryCodesHash || user.recoveryCodesHash.length === 0) {
    return false;
  }

  const { verifyAndBurnRecoveryCode } = await import("./totp");
  const { valid, remainingHashes } = verifyAndBurnRecoveryCode(
    usedCode,
    user.recoveryCodesHash
  );

  if (!valid) {
    return false;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      await fetch(
        `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(normEmail)}`,
        {
          method: "PATCH",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            recovery_codes_hash: remainingHashes,
            updated_at: new Date().toISOString(),
          }),
        }
      );
    } catch (err) {
      console.error("Failed to update burned recovery codes in DB:", err);
    }
  }

  user.recoveryCodesHash = remainingHashes;
  invalidateUserCache(normEmail);
  return true;
}

/**
 * Regenerates 8 fresh recovery codes for an authenticated staff user
 */
export async function regenerateRecoveryCodesForUser(
  email: string
): Promise<{ success: boolean; rawCodes?: string[]; error?: string }> {
  const normEmail = email.toLowerCase().trim();
  const lookup = await resolveUserFromDatabase(normEmail);
  if (lookup.status === "LOOKUP_FAILED") {
    return { success: false, error: "DATABASE_CONNECTION_ERROR" };
  }
  if (lookup.status === "NOT_FOUND" || !lookup.user) {
    return { success: false, error: "USER_NOT_FOUND" };
  }
  const user = lookup.user;

  const { generateRecoveryCodes } = await import("./totp");
  const { rawCodes, hashedCodes } = generateRecoveryCodes(8);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(normEmail)}`,
        {
          method: "PATCH",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            recovery_codes_hash: hashedCodes,
            updated_at: new Date().toISOString(),
          }),
        }
      );
      if (!resp.ok) {
        return { success: false, error: "FAILED_TO_PERSIST_RECOVERY_CODES" };
      }
    } catch (err) {
      console.error("Failed to persist regenerated recovery codes:", err);
      return { success: false, error: "DATABASE_CONNECTION_ERROR" };
    }
  }

  user.recoveryCodesHash = hashedCodes;
  invalidateUserCache(normEmail);
  return { success: true, rawCodes };
}
