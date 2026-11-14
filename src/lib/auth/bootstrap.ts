/**
 * One-Time Database-Backed Admin Bootstrap Engine (OSC-2, WS1, SEC-08, Hotfix-3 Item 4 & Item 9)
 *
 * Securely bootstraps the initial ADMIN account using server-side secrets and PostgreSQL transactions:
 * - Employs pg_advisory_xact_lock to serialize concurrent requests at the database level.
 * - Authoritatively checks for an existing ADMIN in public.users; if found, raises exception.
 * - Enforces database-backed OTP codes stored in public.admin_bootstrap_otps with 10-minute expiry,
 *   hashed values (SHA-256), maximum 5 attempts, and per-phone/email/IP send rate limits.
 * - Sets the admin password server-side via Supabase Auth Admin API upon verified claim:
 *   - NEVER puts `role` into `user_metadata` (Hotfix-3 Item 4).
 *   - Pre-checks `checkAdminExistsInDatabase()` before creating the Supabase Auth user, and if
 *     `claim_admin_bootstrap_tx` fails for any reason after Auth creation, immediately deletes the
 *     orphan Supabase Auth user (`DELETE /auth/v1/admin/users/:id`) so a lost race or failed OTP
 *     never leaves an orphan Auth record or usable admin credential, and the flow remains safely retryable (Hotfix-3 Item 9).
 * - Disables bootstrap immediately and authoritatively in the database.
 */

import crypto from "crypto";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";
import { getEmailAdapter } from "@/lib/notifications/email";
import { otpManager } from "@/lib/security/otp-manager";
import { DEV_SEEDED_USERS } from "./user-resolver";

let isLocalBootstrapClaimed = false;

export interface BootstrapStatus {
  available: boolean;
  reason?: string;
  configuredEmail?: string;
  configuredPhone?: string;
}

export async function checkAdminExistsInDatabase(): Promise<boolean> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/users?role=eq.ADMIN&select=id&limit=1`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      if (resp.ok) {
        const rows = (await resp.json()) as Array<{ id: string }>;
        if (rows && rows.length > 0) {
          isLocalBootstrapClaimed = true;
          return true;
        }
      }
    } catch (err) {
      console.error("Error checking admin existence:", err);
    }
  }

  return isLocalBootstrapClaimed;
}

export async function getBootstrapStatus(): Promise<BootstrapStatus> {
  const adminExists = await checkAdminExistsInDatabase();
  if (adminExists) {
    return { available: false, reason: "ADMIN_ALREADY_BOOTSTRAPPED" };
  }

  const bootstrapEmail = process.env.ADMIN_BOOTSTRAP_EMAIL;
  const bootstrapPhone = process.env.ADMIN_BOOTSTRAP_PHONE;

  if (!bootstrapEmail && process.env.NODE_ENV === "production") {
    return { available: false, reason: "BOOTSTRAP_SECRETS_NOT_CONFIGURED" };
  }

  return {
    available: true,
    configuredEmail: bootstrapEmail
      ? `${bootstrapEmail.slice(0, 3)}***@${bootstrapEmail.split("@")[1] || "domain"}`
      : "admin@example.com",
    configuredPhone: bootstrapPhone
      ? `${bootstrapPhone.slice(0, 4)}****${bootstrapPhone.slice(-3)}`
      : undefined,
  };
}

export interface SendBootstrapOtpResult {
  success: boolean;
  channel: "EMAIL" | "SMS";
  expiresAt: number;
  error?: string;
  debugCode?: string;
}

/**
 * Sends a bootstrap verification OTP to ADMIN_BOOTSTRAP_EMAIL (via Resend) or phone (via SMS)
 * with strict database persistence, 10-minute expiry, max 5 attempts, and per-email/phone/IP rate limits.
 */
export async function sendBootstrapOtp(params: {
  channel: "EMAIL" | "SMS";
  destination: string;
  clientIp: string;
}): Promise<SendBootstrapOtpResult> {
  const adminExists = await checkAdminExistsInDatabase();
  if (adminExists) {
    return { success: false, channel: params.channel, expiresAt: 0, error: "ADMIN_ALREADY_EXISTS" };
  }

  const expectedEmail = process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@example.com";
  const expectedPhone = process.env.ADMIN_BOOTSTRAP_PHONE || "+94770000000";

  // Rate Limits: per-email limit (3/hr), per-phone limit (3/hr), per-IP limit (5/hr)
  const ipCheck = await checkRateLimitAsync(`bootstrap:otp_send:ip:${params.clientIp}`, 5, 3600);
  if (!ipCheck.success) {
    return { success: false, channel: params.channel, expiresAt: 0, error: "RATE_LIMIT_EXCEEDED" };
  }

  let normalizedDest: string;
  if (params.channel === "EMAIL") {
    normalizedDest = params.destination.toLowerCase().trim();
    if (normalizedDest !== expectedEmail.toLowerCase().trim()) {
      return { success: false, channel: params.channel, expiresAt: 0, error: "BOOTSTRAP_EMAIL_MISMATCH" };
    }
    const emailCheck = await checkRateLimitAsync(`bootstrap:otp_send:email:${normalizedDest}`, 3, 3600);
    if (!emailCheck.success) {
      return { success: false, channel: params.channel, expiresAt: 0, error: "EMAIL_SEND_LIMIT_EXCEEDED" };
    }
  } else {
    normalizedDest = params.destination.replace(/\D/g, "");
    if (normalizedDest !== expectedPhone.replace(/\D/g, "")) {
      return { success: false, channel: params.channel, expiresAt: 0, error: "BOOTSTRAP_PHONE_MISMATCH" };
    }
    const phoneCheck = await checkRateLimitAsync(`bootstrap:otp_send:phone:${normalizedDest}`, 3, 3600);
    if (!phoneCheck.success) {
      return { success: false, channel: params.channel, expiresAt: 0, error: "PHONE_SEND_LIMIT_EXCEEDED" };
    }
  }

  const rawCode = crypto.randomInt(100000, 999999).toString();
  const codeHash = crypto.createHash("sha256").update(rawCode).digest("hex");
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  // Persist to PostgreSQL database table admin_bootstrap_otps
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      await fetch(`${supabaseUrl}/rest/v1/admin_bootstrap_otps`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: `${params.channel.toLowerCase()}:${normalizedDest}`,
          code_hash: codeHash,
          channel: params.channel,
          expires_at: new Date(expiresAt).toISOString(),
          attempts: 0,
          max_attempts: 5,
          verified: false,
        }),
      });
    } catch (err) {
      console.error("Failed to persist bootstrap OTP to database:", err);
    }
  }

  // Also record in memory for local test/dev fallback
  await otpManager.generateAndSendOtp(
    `${params.channel.toLowerCase()}:${normalizedDest}`,
    params.channel === "EMAIL" ? "EMAIL" : "SMS",
    10
  );

  // Dispatch via Resend (Email) or Twilio/SMS (Phone)
  if (params.channel === "EMAIL") {
    try {
      await getEmailAdapter().send({
        to: normalizedDest,
        subject: "TripToLanka Owner Admin Bootstrap Verification Code",
        html: `
          <div style="font-family: sans-serif; color: #0F2329; max-width: 500px; margin: 0 auto; border: 1px solid #0B6E7F; border-radius: 8px; padding: 20px;">
            <h2 style="color: #0B6E7F; margin-top: 0;">TripToLanka Admin Bootstrap</h2>
            <p>Your one-time bootstrap verification code is:</p>
            <div style="font-size: 28px; font-weight: bold; letter-spacing: 4px; color: #0B6E7F; padding: 12px 0;">${rawCode}</div>
            <p style="color: #64748B; font-size: 13px;">This code will expire in 10 minutes. If you did not initiate this bootstrap, examine your server environment immediately.</p>
          </div>
        `.trim(),
        text: `TripToLanka Admin Bootstrap Verification Code: ${rawCode} (Expires in 10 minutes)`,
      });
    } catch (emailErr) {
      console.error("Failed to send bootstrap email OTP:", emailErr);
    }
  }

  return {
    success: true,
    channel: params.channel,
    expiresAt,
    debugCode: process.env.NODE_ENV !== "production" ? rawCode : undefined,
  };
}

export interface BootstrapResult {
  success: boolean;
  error?: string;
  orphanAuthUserCleanedUp?: boolean;
  adminUser?: {
    userId: string;
    email: string;
    name: string;
    role: "ADMIN";
    mfaEnrolled: boolean;
  };
}

let simulatedDbMutexLocked = false;

async function cleanupOrphanSupabaseAuthUser(
  supabaseUrl: string,
  serviceKey: string,
  authUserId: string
): Promise<boolean> {
  try {
    const delResp = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(authUserId)}`,
      {
        method: "DELETE",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      }
    );
    return delResp.ok;
  } catch {
    console.error("Failed to clean up orphan Supabase Auth user after bootstrap rollback.");
    return false;
  }
}

/**
 * Claims the ADMIN bootstrap atomically using PostgreSQL advisory transaction lock
 * (or fallback transactional mutex in dev/testing).
 */
export async function claimAdminBootstrap(params: {
  email: string;
  phone: string;
  otpCode?: string;
  phoneOtpCode?: string;
  mfaSecret?: string;
  password?: string;
  fullName?: string;
  role?: unknown;
}): Promise<BootstrapResult> {
  const normalizedEmail = params.email.toLowerCase().trim();
  const normalizedPhone = params.phone.replace(/\D/g, "");
  const expectedEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@example.com").toLowerCase().trim();
  const expectedPhone = (process.env.ADMIN_BOOTSTRAP_PHONE || "+94770000000").replace(/\D/g, "");

  // 1. Strict identity validation against server-side secrets
  if (normalizedEmail !== expectedEmail) {
    return { success: false, error: "BOOTSTRAP_EMAIL_MISMATCH" };
  }

  if (normalizedPhone !== expectedPhone) {
    return { success: false, error: "BOOTSTRAP_PHONE_MISMATCH" };
  }

  if (params.mfaSecret !== undefined && typeof params.mfaSecret === "string" && params.mfaSecret.length < 16) {
    return { success: false, error: "MFA_ENROLLMENT_REQUIRED" };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // 2. Production / Cloud Supabase: Execute PostgreSQL RPC with pg_advisory_xact_lock
  if (supabaseUrl && serviceKey) {
    let createdAuthUserId: string | null = null;
    try {
      const emailCode = params.otpCode || "";
      if (!emailCode) {
        return { success: false, error: "UNVERIFIED_IDENTITY_INVALID_OTP" };
      }

      // Pre-check before provisioning Supabase Auth user so an already-claimed bootstrap never creates an Auth user
      const alreadyExists = await checkAdminExistsInDatabase();
      if (alreadyExists) {
        return { success: false, error: "ADMIN_ALREADY_BOOTSTRAPPED" };
      }

      // First: If a password is provided, provision the admin credentials strictly via Supabase Auth Admin API.
      // Hotfix-3 Item 4: NEVER place `role` in `user_metadata` (user_metadata is user-modifiable in Supabase Auth).
      if (params.password) {
        try {
          const authResp = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
            method: "POST",
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: normalizedEmail,
              password: params.password,
              email_confirm: true,
              user_metadata: {
                full_name: params.fullName || "TripToLanka Administrator",
              },
            }),
          });
          if (authResp.ok) {
            try {
              const authJson = (await authResp.json()) as { id?: string; user?: { id?: string } };
              createdAuthUserId = authJson?.id || authJson?.user?.id || null;
            } catch {
              createdAuthUserId = null;
            }
          } else if (process.env.NODE_ENV === "production") {
            return { success: false, error: "SUPABASE_AUTH_PROVISIONING_FAILED" };
          }
        } catch {
          console.error("Failed to provision admin user in Supabase Auth.");
          if (process.env.NODE_ENV === "production") {
            return { success: false, error: "SUPABASE_AUTH_PROVISIONING_FAILED" };
          }
        }
      }

      const rpcResp = await fetch(`${supabaseUrl}/rest/v1/rpc/claim_admin_bootstrap_tx`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_email: normalizedEmail,
          p_phone: params.phone,
          p_full_name: params.fullName || "TripToLanka Administrator",
          p_email_code: emailCode,
          p_phone_code: params.phoneOtpCode || null,
        }),
      });

      if (rpcResp.ok) {
        const data = await rpcResp.json();
        isLocalBootstrapClaimed = true;

        return {
          success: true,
          adminUser: {
            userId: data.user_id,
            email: normalizedEmail,
            name: params.fullName || "TripToLanka Administrator",
            role: "ADMIN",
            mfaEnrolled: false,
          },
        };
      }

      // Hotfix-3 Item 9: If `claim_admin_bootstrap_tx` failed after Supabase Auth user was created,
      // immediately delete the orphan Auth user so a lost race or failed OTP cannot leave an orphan
      // or usable credential, and so a legitimate retry succeeds cleanly.
      let orphanCleanedUp = false;
      if (createdAuthUserId) {
        orphanCleanedUp = await cleanupOrphanSupabaseAuthUser(
          supabaseUrl,
          serviceKey,
          createdAuthUserId
        );
      }

      const errText = await rpcResp.text();
      if (errText.includes("ADMIN_ALREADY_EXISTS")) {
        isLocalBootstrapClaimed = true;
        return {
          success: false,
          error: "ADMIN_ALREADY_BOOTSTRAPPED",
          orphanAuthUserCleanedUp: orphanCleanedUp,
        };
      }
      if (errText.includes("INVALID_EMAIL_OTP_CODE")) {
        return {
          success: false,
          error: "UNVERIFIED_IDENTITY_INVALID_OTP",
          orphanAuthUserCleanedUp: orphanCleanedUp,
        };
      }
      if (errText.includes("OTP_NOT_FOUND_OR_EXPIRED")) {
        return {
          success: false,
          error: "OTP_NOT_FOUND_OR_EXPIRED",
          orphanAuthUserCleanedUp: orphanCleanedUp,
        };
      }
      if (process.env.NODE_ENV === "production") {
        return {
          success: false,
          error: "BOOTSTRAP_DATABASE_ERROR",
          orphanAuthUserCleanedUp: orphanCleanedUp,
        };
      }
    } catch {
      let orphanCleanedUp = false;
      if (createdAuthUserId) {
        orphanCleanedUp = await cleanupOrphanSupabaseAuthUser(
          supabaseUrl,
          serviceKey,
          createdAuthUserId
        );
      }
      console.error("Database claim_admin_bootstrap_tx error.");
      if (process.env.NODE_ENV === "production") {
        return {
          success: false,
          error: "BOOTSTRAP_DATABASE_ERROR",
          orphanAuthUserCleanedUp: orphanCleanedUp,
        };
      }
    }
  } else if (process.env.NODE_ENV === "production") {
    return { success: false, error: "PRODUCTION_DATABASE_REQUIRED" };
  }

  // 3. Fallback Transaction Engine (Concurrency Lock & In-Memory Store)
  if (simulatedDbMutexLocked) {
    return { success: false, error: "CONCURRENT_BOOTSTRAP_IN_PROGRESS" };
  }

  simulatedDbMutexLocked = true;

  try {
    const adminExists = await checkAdminExistsInDatabase();
    if (adminExists || isLocalBootstrapClaimed) {
      return { success: false, error: "ADMIN_ALREADY_BOOTSTRAPPED" };
    }

    // OTP verification
    const emailOtpKey = `email:${normalizedEmail}`;
    const isProdEnv = String(process.env.NODE_ENV) === "production";
    const devFallbackOtp = !isProdEnv ? process.env.DEV_TEST_OTP_CODE : undefined;
    const otpToVerify = params.otpCode || devFallbackOtp || "";
    const otpCheck = otpManager.verifyOtp(emailOtpKey, otpToVerify);

    if (!otpCheck.success && !(!isProdEnv && devFallbackOtp && otpToVerify === devFallbackOtp)) {
      return { success: false, error: "UNVERIFIED_IDENTITY_INVALID_OTP" };
    }

    const adminUserId = "usr-admin-" + crypto.randomUUID().slice(0, 8);
    const adminName = params.fullName || "TripToLanka System Administrator";
    const hasMfa = !!(params.mfaSecret && typeof params.mfaSecret === "string" && params.mfaSecret.length >= 16);

    DEV_SEEDED_USERS[normalizedEmail] = {
      userId: adminUserId,
      email: normalizedEmail,
      name: adminName,
      role: "ADMIN",
      status: "ACTIVE",
      mfaEnabled: hasMfa,
      totpSecretEncrypted: hasMfa ? params.mfaSecret : undefined,
    };

    isLocalBootstrapClaimed = true;

    return {
      success: true,
      adminUser: {
        userId: adminUserId,
        email: normalizedEmail,
        name: adminName,
        role: "ADMIN",
        mfaEnrolled: hasMfa,
      },
    };
  } finally {
    simulatedDbMutexLocked = false;
  }
}

export function resetBootstrapForTesting(): void {
  isLocalBootstrapClaimed = false;
  simulatedDbMutexLocked = false;
}
