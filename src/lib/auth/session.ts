/**
 * Edge & Node Compatible HMAC Session Token Manager (SEC-01, RBAC-01..15, FIND-01, FIND-04, Hotfix-3 Item 7)
 * Uses Web Crypto API (crypto.subtle) which is standard in Next.js Edge Middleware,
 * Node.js 20+, and Vitest.
 *
 * Session Invariants:
 * - Staff roles (ADMIN, WEBSITE_MANAGER): Max lifetime 8 hours, idle timeout 30 minutes.
 * - Customer & Partner roles: Max lifetime 24 hours.
 * - Supports session_version for instant server-side revocation.
 *
 * Guest Checkout Token Invariants (Hotfix-3 Item 7):
 * - Signed with a dedicated secret (`GUEST_CHECKOUT_HMAC_SECRET`) or a domain-separated HMAC-SHA256 derivation
 *   (`computeHmacHex("pearlians:guest-checkout-token:v1", SESSION_HMAC_SECRET)`), NEVER a raw reuse of `SESSION_HMAC_SECRET`.
 * - Short-lived: 15 minutes (900 seconds) default TTL, matching the 15-minute inventory soft-hold window.
 * - Single-use for draft creation: bound to a unique `guestId`; once a draft booking is created by `guestId`,
 *   that `guestId` is marked consumed for creation and bound exclusively to that `bookingRef`.
 * - Strict ownership isolation: a guest checkout token can ONLY read the booking whose `guestId` matches the token's `guestId`.
 */

export type UserRole =
  | "ADMIN"
  | "WEBSITE_MANAGER"
  | "CUSTOMER"
  | "HOTEL_OWNER"
  | "VEHICLE_OWNER"
  | "INFLUENCER";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  status: "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED" | "BLOCKED";
  linkedHotelId?: string;
  linkedVehicleId?: string;
  linkedInfluencerId?: string;
  mfaVerified?: boolean;
  sessionVersion?: number;
  issuedAt?: number;
  lastActive?: number;
  exp: number; // Unix timestamp in seconds
}

export const SESSION_COOKIE_NAME = "pearlians_session";
export const GUEST_CHECKOUT_COOKIE_NAME = "pearlians_guest_checkout";
export const GUEST_CHECKOUT_DOMAIN_LABEL = "pearlians:guest-checkout-token:v1";
export const DEFAULT_GUEST_CHECKOUT_TTL_SECONDS = 15 * 60; // 15 minutes (900 seconds)

function getSessionSecret(): string {
  const secret =
    typeof process !== "undefined" ? process.env?.SESSION_HMAC_SECRET : undefined;
  if (!secret) {
    if (
      typeof process !== "undefined" &&
      process.env?.NODE_ENV === "production" &&
      process.env?.NEXT_PHASE !== "phase-production-build"
    ) {
      throw new Error(
        "FATAL SECURITY VIOLATION (SEC-07): SESSION_HMAC_SECRET is strictly required in production with zero fallback."
      );
    }
    return process.env?.DEV_SESSION_HMAC_SECRET || "dev-only-ephemeral-session-key-0000";
  }
  return secret;
}

/**
 * Derives a domain-separated signing key for Guest Checkout Tokens (Hotfix-3 Item 7).
 * Uses `GUEST_CHECKOUT_HMAC_SECRET` if explicitly configured, or `HMAC-SHA256("pearlians:guest-checkout-token:v1", SESSION_HMAC_SECRET)`
 * so raw `SESSION_HMAC_SECRET` signatures can never be confused across token types.
 */
export async function getGuestCheckoutSigningKey(): Promise<string> {
  const dedicatedSecret =
    typeof process !== "undefined" ? process.env?.GUEST_CHECKOUT_HMAC_SECRET : undefined;
  if (dedicatedSecret && dedicatedSecret.trim().length > 0) {
    return dedicatedSecret.trim();
  }
  return computeHmacHex(GUEST_CHECKOUT_DOMAIN_LABEL, getSessionSecret());
}

export interface GuestCheckoutTokenPayload {
  type: "GUEST_CHECKOUT";
  guestId: string;
  singleUseCreation: true;
  issuedAt: number;
  exp: number;
}

export async function signGuestCheckoutToken(
  guestId = "guest-checkout",
  ttlSeconds = DEFAULT_GUEST_CHECKOUT_TTL_SECONDS
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: GuestCheckoutTokenPayload = {
    type: "GUEST_CHECKOUT",
    guestId,
    singleUseCreation: true,
    issuedAt: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const guestKey = await getGuestCheckoutSigningKey();
  const sigHex = await computeHmacHex(encodedPayload, guestKey);
  return `${encodedPayload}.${sigHex}`;
}

export async function verifyGuestCheckoutToken(
  token?: string | null
): Promise<GuestCheckoutTokenPayload | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const guestKey = await getGuestCheckoutSigningKey();
    const expectedSig = await computeHmacHex(encodedPayload, guestKey);
    if (!timingSafeHexEqual(providedSig, expectedSig)) {
      return null;
    }
    const decoded = JSON.parse(fromBase64Url(encodedPayload)) as GuestCheckoutTokenPayload;
    if (
      !decoded ||
      decoded.type !== "GUEST_CHECKOUT" ||
      typeof decoded.guestId !== "string" ||
      !decoded.guestId ||
      typeof decoded.exp !== "number"
    ) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(str, "utf-8").toString("base64")
      : btoa(binary);
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(b64url: string): string {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "===".slice((b64.length + 3) % 4);
  if (typeof Buffer !== "undefined") {
    return Buffer.from(padded, "base64").toString("utf-8");
  }
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function computeHmacHex(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Signs an authenticated session token with role-based TTLs:
 * - Staff: 8 hours max
 * - Customer/Partner: 24 hours max
 */
export async function signSessionToken(
  payload: Omit<SessionPayload, "exp">,
  ttlSeconds?: number
): Promise<string> {
  const isStaff = payload.role === "ADMIN" || payload.role === "WEBSITE_MANAGER";
  const defaultTtl = isStaff ? 8 * 3600 : 24 * 3600;
  const effectiveTtl = ttlSeconds !== undefined ? ttlSeconds : defaultTtl;
  const nowSec = Math.floor(Date.now() / 1000);

  const fullPayload: SessionPayload = {
    sessionVersion: 1,
    issuedAt: nowSec,
    lastActive: nowSec,
    ...payload,
    exp: nowSec + effectiveTtl,
  };
  const encodedPayload = toBase64Url(JSON.stringify(fullPayload));
  const sigHex = await computeHmacHex(encodedPayload, getSessionSecret());
  return `${encodedPayload}.${sigHex}`;
}

/**
 * Verifies session signature, expiration, and idle timeout
 */
export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const expectedSig = await computeHmacHex(encodedPayload, getSessionSecret());
    if (!timingSafeHexEqual(providedSig, expectedSig)) {
      return null;
    }

    const decoded = JSON.parse(fromBase64Url(encodedPayload)) as SessionPayload;
    if (!decoded || typeof decoded.exp !== "number") {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    // Hard expiration check
    if (nowSec > decoded.exp) {
      return null;
    }

    // Idle timeout check: Staff 30 minutes, Customer/Partner 12 hours
    const isStaff = decoded.role === "ADMIN" || decoded.role === "WEBSITE_MANAGER";
    const idleLimitSec = isStaff ? 30 * 60 : 12 * 3600;
    if (decoded.lastActive && nowSec - decoded.lastActive > idleLimitSec) {
      return null; // Inactive session revoked
    }

    return decoded;
  } catch {
    return null;
  }
}

export function getRoleFromEmail(email: string): UserRole {
  const norm = email.toLowerCase().trim();
  if (norm.includes("admin@")) return "ADMIN";
  if (norm.includes("ops@") || norm.includes("manager@")) return "WEBSITE_MANAGER";
  if (norm.includes("hotel@") || norm.includes("reservations@")) return "HOTEL_OWNER";
  if (norm.includes("driver@") || norm.includes("fleet@") || norm.includes("chauffeur@"))
    return "VEHICLE_OWNER";
  if (norm.includes("influencer@") || norm.includes("creator@")) return "INFLUENCER";
  return "CUSTOMER";
}

export function getDefaultRedirectForRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
    case "WEBSITE_MANAGER":
      return "/admin";
    case "HOTEL_OWNER":
      return "/partner/hotel";
    case "VEHICLE_OWNER":
      return "/partner/vehicle";
    case "INFLUENCER":
      return "/influencer";
    case "CUSTOMER":
    default:
      return "/account";
  }
}
