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

export const DEV_SEEDED_USERS: Record<string, ResolvedUserRecord> = {
  "admin@pearlians.com": {
    userId: "usr-admin-001",
    email: "admin@pearlians.com",
    name: "Nalin Perera (Admin)",
    role: "ADMIN",
    status: "ACTIVE",
    mfaEnabled: true,
    totpSecretEncrypted: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
    sessionVersion: 1,
    recoveryCodesHash: [
      // SHA-256 for test code "RECO-1234"
      "9aed62993d2cc88b1b48d0602865466e46bfee559c32b745d1aae11a32b764c3",
    ],
  },
  "ops@pearlians.com": {
    userId: "usr-manager-001",
    email: "ops@pearlians.com",
    name: "Dilani Silva (Website Manager)",
    role: "WEBSITE_MANAGER",
    status: "ACTIVE",
    mfaEnabled: true,
    totpSecretEncrypted: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
    sessionVersion: 1,
    recoveryCodesHash: [
      "687e148e228be0bc364177d9c6beeeecbbd0c64c76b1fec3b8ceea928a694a55",
    ],
  },
  "reservations@heritance.lk": {
    userId: "usr-hotel-001",
    email: "reservations@heritance.lk",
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

const PRISTINE_SEEDED_USERS = JSON.parse(JSON.stringify(DEV_SEEDED_USERS));

export function resetSeededUsersForTesting(): void {
  for (const key of Object.keys(DEV_SEEDED_USERS)) {
    delete DEV_SEEDED_USERS[key];
  }
  Object.assign(DEV_SEEDED_USERS, JSON.parse(JSON.stringify(PRISTINE_SEEDED_USERS)));
}

/**
 * Authoritatively resolves user role and attributes strictly from the database (RBAC-01, SEC-08).
 * The client cannot supply their own role in the request body.
 */
export async function resolveUserFromDatabase(email: string): Promise<ResolvedUserRecord | null> {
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
        }
      );
      if (resp.ok) {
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
        if (rows && rows.length > 0) {
          const row = rows[0];
          return {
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
          };
        }
      }
    } catch (err) {
      console.error("Database user query error:", err);
    }
  }

  // Development fallback for seeded development accounts only
  if (process.env.NODE_ENV !== "production") {
    if (DEV_SEEDED_USERS[normEmail]) {
      return DEV_SEEDED_USERS[normEmail];
    }
  }

  return null;
}

export async function resolveUserByEmailOrId(idOrEmail: string): Promise<ResolvedUserRecord | null> {
  if (idOrEmail.includes("@")) {
    return resolveUserFromDatabase(idOrEmail);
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
        }
      );
      if (resp.ok) {
        const rows = await resp.json();
        if (Array.isArray(rows) && rows.length > 0) {
          const row = rows[0];
          return {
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
          };
        }
      }
    } catch (err) {
      console.error("Database user query error by ID:", err);
    }
  }

  if (process.env.NODE_ENV !== "production") {
    const devUser = Object.values(DEV_SEEDED_USERS).find(
      (u) => u.userId === idOrEmail || u.email.toLowerCase() === idOrEmail.toLowerCase()
    );
    if (devUser) return devUser;

    if (
      idOrEmail.includes("cust") ||
      idOrEmail.includes("traveler") ||
      idOrEmail.includes("customer") ||
      idOrEmail === "c@pearlians.com"
    ) {
      return {
        userId: idOrEmail,
        email: idOrEmail.includes("@") ? idOrEmail : `${idOrEmail}@example.com`,
        name: "Test Customer",
        role: "CUSTOMER",
        status: "ACTIVE",
        sessionVersion: 1,
      };
    }
  }

  return null;
}

/**
 * Validates active session on every authenticated server request (SEC-08, FIND-01).
 * Checks database for immediate status, role consistency, and session_version revocation.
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

export async function validateActiveUserSession(session: SessionPayload): Promise<{
  valid: boolean;
  user?: ResolvedUserRecord;
  reason?: string;
  source?: "CACHE" | "DATABASE" | "DEGRADED_FALLBACK";
}> {
  const lookupKey = (session.userId || session.email).toLowerCase().trim();

  // 1. In-memory 30-second cache check (Item D: reduces per-request latency from ~50ms to <0.1ms)
  const cached = userSessionCache.get(lookupKey);
  const now = Date.now();
  if (cached && (now - cached.cachedAt) < USER_CACHE_TTL_MS) {
    const user = cached.user;
    if (user.status === "BLOCKED" || user.status === "SUSPENDED") {
      return { valid: false, reason: `ACCOUNT_${user.status}` };
    }
    if (user.role !== session.role) {
      return { valid: false, reason: "ROLE_MISMATCH" };
    }
    const dbVersion = user.sessionVersion ?? 1;
    const tokenVersion = session.sessionVersion ?? 1;
    if (dbVersion > tokenVersion) {
      return { valid: false, reason: "SESSION_REVOKED" };
    }
    return { valid: true, user, source: "CACHE" };
  }

  // 2. Fetch fresh record from DB
  let user: ResolvedUserRecord | null = null;
  let isDbError = false;

  try {
    user = await resolveUserByEmailOrId(session.userId || session.email);
  } catch (err) {
    console.error("Database connection failure in validateActiveUserSession:", err);
    isDbError = true;
  }

  // 3. Database Unreachable Handling (Item D)
  if (!user) {
    const isCloudConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
    if (isCloudConfigured && (isDbError || process.env.NODE_ENV === "production")) {
      // Staff roles MUST FAIL CLOSED (Item D)
      if (session.role === "ADMIN" || session.role === "WEBSITE_MANAGER") {
        return { valid: false, reason: "DB_UNREACHABLE_STAFF_FAIL_CLOSED" };
      }
      // Partner roles MUST FAIL CLOSED (Item D)
      if (session.role === "HOTEL_OWNER" || session.role === "VEHICLE_OWNER" || session.role === "INFLUENCER") {
        return { valid: false, reason: "DB_UNREACHABLE_PARTNER_FAIL_CLOSED" };
      }
      // Customer role: degraded read-only fallback
      if (session.role === "CUSTOMER") {
        return {
          valid: true,
          user: {
            userId: session.userId,
            email: session.email,
            name: session.name || "Customer",
            role: "CUSTOMER",
            status: "ACTIVE",
            sessionVersion: session.sessionVersion || 1,
          },
          source: "DEGRADED_FALLBACK",
        };
      }
    }
    return { valid: false, reason: "USER_NOT_FOUND" };
  }

  // Populate 30s cache
  userSessionCache.set(lookupKey, { user, cachedAt: now });
  if (user.userId) {
    userSessionCache.set(user.userId.toLowerCase(), { user, cachedAt: now });
  }

  // Immediate status revocation
  if (user.status === "BLOCKED" || user.status === "SUSPENDED") {
    return { valid: false, reason: `ACCOUNT_${user.status}` };
  }

  // Immediate role revocation
  if (user.role !== session.role) {
    return { valid: false, reason: "ROLE_MISMATCH" };
  }

  // Immediate session revocation via session_version
  const dbVersion = user.sessionVersion ?? 1;
  const tokenVersion = session.sessionVersion ?? 1;
  if (dbVersion > tokenVersion) {
    return { valid: false, reason: "SESSION_REVOKED" };
  }

  return { valid: true, user, source: "DATABASE" };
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

  const devUser = Object.values(DEV_SEEDED_USERS).find(
    (u) => u.email.toLowerCase() === norm || u.userId === identifier
  );
  if (devUser) {
    devUser.status = "BLOCKED";
    devUser.sessionVersion = (devUser.sessionVersion || 1) + 100;
    return true;
  }
  return false;
}

/**
 * Revokes all active sessions for a user by incrementing session_version
 */
export async function revokeUserSessions(identifier: string): Promise<boolean> {
  const norm = identifier.toLowerCase().trim();
  const user = await resolveUserByEmailOrId(identifier);
  if (!user) return false;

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
  return true;
}

/**
 * Verifies email and password against Supabase Auth (or test seeds)
 * Returns valid: false if unknown email or wrong password.
 */
export async function verifyUserCredentials(
  email: string,
  password: string
): Promise<{ valid: boolean; user: ResolvedUserRecord | null; error?: string }> {
  const normEmail = email.toLowerCase().trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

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
      const user = await resolveUserFromDatabase(normEmail);
      if (!user) {
        return { valid: false, user: null, error: "USER_RECORD_NOT_FOUND" };
      }
      return { valid: true, user };
    } catch (err) {
      console.error("Supabase Auth verification error:", err);
      return { valid: false, user: null, error: "AUTH_SERVICE_UNAVAILABLE" };
    }
  }

  // Development and test verification
  if (process.env.NODE_ENV !== "production") {
    const user = DEV_SEEDED_USERS[normEmail];
    if (!user) {
      return { valid: false, user: null, error: "UNKNOWN_EMAIL" };
    }

    if (password !== "secure_password_123" && password !== "Secure_password_123") {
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
  const user = await resolveUserFromDatabase(normEmail);
  if (!user || !user.totpSecretEncrypted) {
    return false;
  }

  const { verifyTotpCodeStrict } = await import("./totp");
  return verifyTotpCodeStrict(user.totpSecretEncrypted, totpCode);
}

/**
 * Burns a single-use recovery code upon successful login
 */
export async function burnRecoveryCodeForUser(
  email: string,
  usedCode: string
): Promise<boolean> {
  const normEmail = email.toLowerCase().trim();
  const user = await resolveUserFromDatabase(normEmail);
  if (!user || !user.recoveryCodesHash || user.recoveryCodesHash.length === 0) {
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
  return true;
}

/**
 * Regenerates 8 fresh recovery codes for an authenticated staff user
 */
export async function regenerateRecoveryCodesForUser(
  email: string
): Promise<{ success: boolean; rawCodes?: string[]; error?: string }> {
  const normEmail = email.toLowerCase().trim();
  const user = await resolveUserFromDatabase(normEmail);
  if (!user) {
    return { success: false, error: "USER_NOT_FOUND" };
  }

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
  return { success: true, rawCodes };
}
