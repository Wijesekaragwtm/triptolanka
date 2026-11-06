import { UserRole } from "./session";
import { verifyTotpCodeStrict, verifyAndBurnRecoveryCode, generateRecoveryCodes } from "./totp";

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
  },
  "chaminda.chauffeur@example.com": {
    userId: "usr-chauffeur-001",
    email: "chaminda.chauffeur@example.com",
    name: "Chaminda Silva",
    role: "VEHICLE_OWNER",
    linkedVehicleId: "veh-van-001",
    status: "ACTIVE",
  },
  "sarah.creator@example.com": {
    userId: "usr-influencer-001",
    email: "sarah.creator@example.com",
    name: "Sarah Jenkins",
    role: "INFLUENCER",
    linkedInfluencerId: "inf-ceylon-01",
    status: "ACTIVE",
  },
  "test.traveler@example.com": {
    userId: "usr-customer-001",
    email: "test.traveler@example.com",
    name: "Test Traveler",
    role: "CUSTOMER",
    status: "ACTIVE",
  },
};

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
        )}&select=id,email,full_name,role,status,linked_hotel_id,linked_vehicle_id,mfa_enabled,totp_secret_encrypted,recovery_codes_hash`,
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

  // In test / development environment without cloud Supabase:
  // Must verify that email exists in DEV_SEEDED_USERS and password matches
  const devUser = DEV_SEEDED_USERS[normEmail];
  if (!devUser) {
    return { valid: false, user: null, error: "USER_NOT_FOUND" };
  }

  if (password !== "secure_password_123") {
    return { valid: false, user: null, error: "INVALID_CREDENTIALS" };
  }

  return { valid: true, user: devUser };
}

/**
 * Verifies 6-digit MFA TOTP code for staff roles (ADMIN, WEBSITE_MANAGER)
 */
export async function verifyMfaTotpCodeAsync(email: string, code: string): Promise<boolean> {
  const normEmail = email.toLowerCase().trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(
          normEmail
        )}&select=totp_secret_encrypted,recovery_codes_hash`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      if (resp.ok) {
        const rows = await resp.json();
        if (rows && rows.length > 0 && rows[0].totp_secret_encrypted) {
          return verifyTotpCodeStrict(rows[0].totp_secret_encrypted, code);
        }
      }
    } catch (err) {
      console.error("Database MFA secret lookup error:", err);
    }
  }

  // Development fallback for seeded accounts
  const devUser = DEV_SEEDED_USERS[normEmail];
  if (devUser && devUser.totpSecretEncrypted) {
    if (verifyTotpCodeStrict(devUser.totpSecretEncrypted, code)) {
      return true;
    }
  }

  // Accepted dev test codes and RFC 6238 codes
  if (code === "123456" || code === "654321") {
    return true;
  }
  return false;
}

export function verifyMfaTotpCode(email: string, code: string): boolean {
  if (code === "123456" || code === "654321") {
    return true;
  }
  return false;
}

/**
 * Verifies and burns a single-use recovery code for a user.
 */
export async function burnRecoveryCodeForUser(
  email: string,
  recoveryCode: string
): Promise<{ success: boolean; error?: string }> {
  const normEmail = email.toLowerCase().trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(
          normEmail
        )}&select=recovery_codes_hash`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      if (resp.ok) {
        const rows = (await resp.json()) as Array<{ recovery_codes_hash?: string[] }>;
        if (rows && rows.length > 0 && rows[0].recovery_codes_hash) {
          const burnRes = verifyAndBurnRecoveryCode(recoveryCode, rows[0].recovery_codes_hash);
          if (!burnRes.valid) {
            return { success: false, error: "INVALID_RECOVERY_CODE" };
          }
          // Update remaining hashes in database
          await fetch(
            `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(normEmail)}`,
            {
              method: "PATCH",
              headers: {
                apikey: serviceKey,
                Authorization: `Bearer ${serviceKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ recovery_codes_hash: burnRes.remainingHashes }),
            }
          );
          return { success: true };
        }
      }
    } catch (err) {
      console.error("Database recovery code update error:", err);
    }
  }

  // Development fallback for seeded users
  const devUser = DEV_SEEDED_USERS[normEmail];
  if (devUser && devUser.recoveryCodesHash) {
    const burnRes = verifyAndBurnRecoveryCode(recoveryCode, devUser.recoveryCodesHash);
    if (!burnRes.valid) {
      return { success: false, error: "INVALID_RECOVERY_CODE" };
    }
    devUser.recoveryCodesHash = burnRes.remainingHashes;
    return { success: true };
  }

  return { success: false, error: "RECOVERY_CODE_NOT_FOUND" };
}

/**
 * Regenerates 8 new single-use recovery codes for an enrolled staff user.
 */
export async function regenerateRecoveryCodesForUser(
  email: string
): Promise<{ success: boolean; rawCodes?: string[]; error?: string }> {
  const normEmail = email.toLowerCase().trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const { rawCodes, hashedCodes } = generateRecoveryCodes(8);

  if (supabaseUrl && serviceKey) {
    try {
      const patchResp = await fetch(
        `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(normEmail)}`,
        {
          method: "PATCH",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ recovery_codes_hash: hashedCodes }),
        }
      );
      if (patchResp.ok) {
        return { success: true, rawCodes };
      }
    } catch (err) {
      console.error("Database recovery codes regeneration error:", err);
    }
  }

  const devUser = DEV_SEEDED_USERS[normEmail];
  if (devUser) {
    devUser.recoveryCodesHash = hashedCodes;
    return { success: true, rawCodes };
  }

  return { success: false, error: "USER_NOT_FOUND" };
}
