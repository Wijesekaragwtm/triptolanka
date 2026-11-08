import type { PricingResult } from "@/lib/pricing";

export interface ServerBookingRecord {
  bookingRef: string;
  status: "DRAFT" | "SOFT_HOLD" | "PAID_DEPOSIT" | "PAID_LOCKED" | "CANCELLED" | "REFUNDED" | "IN_PROGRESS" | "COMPLETED" | "CONFIRMED";
  pricing: PricingResult;
  paymentPlan: "DEPOSIT_30" | "FULL_100" | "SPLIT_SHARE" | "BALANCE";
  paymentMethod?: "CARD" | "WIRE" | "SPLIT";
  currency: string;
  startDate: string;
  endDate?: string;
  destinations?: string[];
  holdExpiresAt?: string;
  createdAt: string;
  paidAmountCents?: number;
  ownerUserId?: string;
  customerEmail?: string;
  guestId?: string;
}

export interface ServerPaymentRecord {
  orderId: string;
  bookingRef: string;
  gateway: "PAYHERE" | "STRIPE" | "WIRE";
  merchantId: string;
  expectedCurrency: string; // e.g. "USD" or "LKR"
  expectedAmountCents: number; // integer minor units (e.g. 51000 for $510.00 USD, or 15300000 for LKR)
  exchangeRateLocked?: number; // e.g. 300.0 LKR per USD
  contractAmountUsdCents?: number; // e.g. 51000 cents ($510.00 USD)
  status: "PENDING" | "CAPTURED" | "FAILED" | "FLAGGED_MISMATCH";
  createdAt: string;
}

// Bounded in-memory booking store for dev/testing and webhook correlation
export const serverBookingsStore = new Map<string, ServerBookingRecord>();

// Bounded in-memory payment record store for dev/testing and webhook correlation
export const serverPaymentsStore = new Map<string, ServerPaymentRecord>();

// Bounded in-memory guest token map used ONLY in development/test when Supabase is unconfigured
export const guestTokenBookingsMap = new Map<string, string>();
const inFlightGuestClaims = new Set<string>();

function isLiveSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    url &&
      key &&
      !url.includes("placeholder.supabase.co") &&
      key !== "placeholder-service-key"
  );
}

export interface GuestTokenClaimResult {
  claimed: boolean;
  reason?: "GUEST_TOKEN_ALREADY_USED" | "DATABASE_UNAVAILABLE";
  boundBookingRef?: string;
}

/**
 * Atomically claims a single-use guest checkout token for `guestId` and binds it to `bookingRef`
 * (Hotfix-4 Item 4).
 *
 * Persistence & Fail-Closed Rules:
 * - When Supabase is configured (or in production): calls PostgreSQL RPC `claim_guest_checkout_token_tx`
 *   (or inserts into `public.guest_checkout_claims` with PRIMARY KEY `guest_id`).
 * - If the database is unreachable or `public.guest_checkout_claims` is missing (HTTP 404/5xx or network error),
 *   fails closed with `{ claimed: false, reason: "DATABASE_UNAVAILABLE" }` (HTTP 503).
 * - In production, if Supabase is not configured at all, fails closed with `DATABASE_UNAVAILABLE`.
 * - In local development / unit tests without a live Supabase URL: uses an atomic in-process lock + Map
 *   so parallel `Promise.all` calls serialize deterministically and exactly one succeeds.
 */
export async function claimGuestTokenBookingAsync(
  guestId: string,
  bookingRef: string,
  ttlSeconds = 900
): Promise<GuestTokenClaimResult> {
  const isProd = String(process.env.NODE_ENV) === "production";

  if (isLiveSupabaseConfigured()) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

    try {
      const rpcResp = await fetch(`${supabaseUrl}/rest/v1/rpc/claim_guest_checkout_token_tx`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_guest_id: guestId,
          p_booking_ref: bookingRef,
          p_ttl_seconds: ttlSeconds,
        }),
      });

      if (rpcResp.status === 404 || rpcResp.status >= 500) {
        console.error(
          `[FAIL CLOSED] guest_checkout_claims RPC unavailable (HTTP ${rpcResp.status}). Refusing guest token claim.`
        );
        return { claimed: false, reason: "DATABASE_UNAVAILABLE" };
      }

      if (!rpcResp.ok) {
        // If PostgREST returns 409 unique violation directly
        if (rpcResp.status === 409) {
          return { claimed: false, reason: "GUEST_TOKEN_ALREADY_USED" };
        }
        return { claimed: false, reason: "DATABASE_UNAVAILABLE" };
      }

      const data = (await rpcResp.json()) as {
        claimed?: boolean;
        reason?: string;
        bound_booking_ref?: string;
      };

      if (data && data.claimed === true) {
        guestTokenBookingsMap.set(guestId, bookingRef);
        return { claimed: true, boundBookingRef: bookingRef };
      }

      return {
        claimed: false,
        reason: "GUEST_TOKEN_ALREADY_USED",
        boundBookingRef: data?.bound_booking_ref,
      };
    } catch (err) {
      console.error("[FAIL CLOSED] Database error during claimGuestTokenBookingAsync:", err);
      return { claimed: false, reason: "DATABASE_UNAVAILABLE" };
    }
  }

  if (isProd) {
    console.error(
      "[FAIL CLOSED] Supabase is not configured in production for guest_checkout_claims. Refusing guest token claim."
    );
    return { claimed: false, reason: "DATABASE_UNAVAILABLE" };
  }

  // Local dev / unit test atomic synchronous reservation
  const existing = guestTokenBookingsMap.get(guestId);
  if (existing || inFlightGuestClaims.has(guestId)) {
    return {
      claimed: false,
      reason: "GUEST_TOKEN_ALREADY_USED",
      boundBookingRef: existing,
    };
  }

  inFlightGuestClaims.add(guestId);
  try {
    if (guestTokenBookingsMap.size >= 1000) {
      const oldestGuest = guestTokenBookingsMap.keys().next().value;
      if (oldestGuest) guestTokenBookingsMap.delete(oldestGuest);
    }
    guestTokenBookingsMap.set(guestId, bookingRef);
    return { claimed: true, boundBookingRef: bookingRef };
  } finally {
    inFlightGuestClaims.delete(guestId);
  }
}

export interface GuestTokenLookupResult {
  status: "FOUND" | "NOT_FOUND" | "DATABASE_UNAVAILABLE";
  boundBookingRef?: string;
}

/**
 * Looks up the booking reference bound to `guestId` in `public.guest_checkout_claims` (Hotfix-4 Item 4).
 * Fails closed (`DATABASE_UNAVAILABLE`) if the database is unreachable in production or when Supabase is configured.
 */
export async function getGuestTokenBookingAsync(guestId: string): Promise<GuestTokenLookupResult> {
  const isProd = String(process.env.NODE_ENV) === "production";

  if (isLiveSupabaseConfigured()) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/guest_checkout_claims?guest_id=eq.${encodeURIComponent(
          guestId
        )}&select=guest_id,booking_ref,expires_at`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );

      if (!resp.ok) {
        console.error(
          `[FAIL CLOSED] guest_checkout_claims lookup failed (HTTP ${resp.status}).`
        );
        return { status: "DATABASE_UNAVAILABLE" };
      }

      const rows = (await resp.json()) as Array<{
        guest_id: string;
        booking_ref: string;
        expires_at?: string;
      }>;
      if (!Array.isArray(rows) || rows.length === 0) {
        return { status: "NOT_FOUND" };
      }
      return { status: "FOUND", boundBookingRef: rows[0].booking_ref };
    } catch (err) {
      console.error("[FAIL CLOSED] Database error during getGuestTokenBookingAsync:", err);
      return { status: "DATABASE_UNAVAILABLE" };
    }
  }

  if (isProd) {
    return { status: "DATABASE_UNAVAILABLE" };
  }

  const bound = guestTokenBookingsMap.get(guestId);
  if (!bound) {
    return { status: "NOT_FOUND" };
  }
  return { status: "FOUND", boundBookingRef: bound };
}
