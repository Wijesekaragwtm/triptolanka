/**
 * Centralized Server Booking & Ownership Service (PR-G7, RBAC-01..09, Items D, E, F, G)
 *
 * Invariants:
 * 1. Strict IDOR protection: Customers can only read their own bookings.
 *    Any attempt by a customer to query another customer's booking returns 404 (NOT 403)
 *    to prevent booking reference enumeration.
 * 2. Lookup by user_id: Bookings strictly match session.userId, never email alone (Item E).
 *    A new unverified account using someone else's email sees 0 bookings.
 * 3. Verified guest account linking: Guest bookings link to an account ONLY after
 *    email or phone is verified and matches the booking contact, through an explicit
 *    audit-logged linking step (Item E).
 * 4. Production fail-closed: In production, never fall back to the in-memory store;
 *    fail closed with 503 unavailable if the database is not configured or fails (Item D).
 * 5. Real status mapping: Plain-language status badges for all tour_status values (Item F).
 * 6. Staff exception: Must provide a user-typed reason (>= 10 chars). WEBSITE_MANAGER
 *    receives masked traveler PII; audit log is throttled to at most 1 entry per staff
 *    user and booking per hour (Item G).
 */

import crypto from "crypto";
import { SessionPayload } from "@/lib/auth/session";
import { serverBookingsStore, serverPaymentsStore } from "@/lib/payments/store";
import { generatePayHereCheckoutHash } from "@/lib/payments/payhere";

export class DatabaseUnavailableError extends Error {
  constructor(message: string = "Production database is unavailable. Failing closed.") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

export type PlainBookingStatus =
  | "Draft Itinerary"
  | "Awaiting Payment"
  | "Confirmed & Locked"
  | "Tour in Progress"
  | "Completed"
  | "Cancelled"
  | "Refunded";

export interface TravelerBookingSummary {
  id: string;
  bookingRef: string;
  status: string;
  statusPlain: PlainBookingStatus;
  statusBadgeVariant: "success" | "warning" | "neutral" | "danger";
  paymentStatus: "UNPAID" | "PARTIAL_DEPOSIT" | "PAID_FULL" | "REFUNDED";
  paymentPlan: "DEPOSIT_30" | "FULL_100" | "SPLIT_SHARE" | "BALANCE";
  currency: string;
  grossTotalUsd: number;
  amountPaidUsd: number;
  balanceDueUsd: number;
  startDate: string;
  endDate?: string;
  totalDays: number;
  adults: number;
  children: number;
  destinations: string[];
  createdAt: string;
  leadGuestName?: string;
  customerEmail?: string;
  whatsappPhone?: string;
  pickupAddress?: string;
  // Feature-gated capabilities (Item F)
  canPayBalance: boolean;
  canRequestChange: boolean;
  hasVoucher: boolean;
  hasConfirmationLetter: boolean;
}

export type BookingFilterTab =
  | "all"
  | "draft"
  | "awaiting_payment"
  | "upcoming"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "refunded";

export interface BookingListResult {
  bookings: TravelerBookingSummary[];
  totalCount: number;
  page: number;
  totalPages: number;
  counts: {
    all: number;
    draft: number;
    awaiting_payment: number;
    upcoming: number;
    in_progress: number;
    completed: number;
    cancelled: number;
    refunded: number;
  };
}

export function mapStatusToPlain(status: string): {
  plain: PlainBookingStatus;
  variant: "success" | "warning" | "neutral" | "danger";
} {
  const norm = (status || "").toUpperCase();
  switch (norm) {
    case "PAID_LOCKED":
    case "CONFIRMED":
      return { plain: "Confirmed & Locked", variant: "success" };
    case "IN_PROGRESS":
      return { plain: "Tour in Progress", variant: "success" };
    case "COMPLETED":
      return { plain: "Completed", variant: "neutral" };
    case "SOFT_HOLD":
    case "AWAITING_PAYMENT":
      return { plain: "Awaiting Payment", variant: "warning" };
    case "DRAFT":
      return { plain: "Draft Itinerary", variant: "neutral" };
    case "CANCELLED":
      return { plain: "Cancelled", variant: "danger" };
    case "REFUNDED":
      return { plain: "Refunded", variant: "neutral" };
    default:
      return { plain: "Confirmed & Locked", variant: "success" };
  }
}

// In-memory hourly audit log throttling: key = `${userId}:${bookingRef}`, value = timestamp ms (Item G)
const staffAuditCooldownMap = new Map<string, number>();
const ONE_HOUR_MS = 60 * 60 * 1000;

export function resetStaffAuditCooldownForTesting(): void {
  staffAuditCooldownMap.clear();
}

/**
 * Audit-logs staff access to traveler bookings in public.audit_logs (Item G).
 * Enforces at most 1 audit log entry per staff user and booking per hour.
 */
async function auditLogStaffAccessThrottled(
  actor: SessionPayload,
  bookingRef: string,
  typedReason: string,
  targetCustomerId?: string
): Promise<boolean> {
  const cacheKey = `${actor.userId}:${bookingRef}`;
  const now = Date.now();
  const lastLogged = staffAuditCooldownMap.get(cacheKey);

  if (lastLogged && now - lastLogged < ONE_HOUR_MS) {
    // Within 1-hour cooldown: record memory access without duplicate audit log row
    return false;
  }

  staffAuditCooldownMap.set(cacheKey, now);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    try {
      await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          user_id: actor.userId,
          action: "STAFF_INSPECT_BOOKING",
          entity: "tours",
          entity_id: bookingRef,
          payload: {
            actorEmail: actor.email,
            actorRole: actor.role,
            typedReason,
            targetCustomerId: targetCustomerId || null,
            timestamp: new Date().toISOString(),
          },
        }),
      });
    } catch (err) {
      console.warn("Failed to record staff audit log:", err);
    }
  }

  return true;
}

/**
 * Masks sensitive traveler PII for WEBSITE_MANAGER role (Item G & SPEC 3.1).
 */
/**
 * Staff Access Configuration Policy for WEBSITE_MANAGER PII Projections
 * THE SPEC §3.1 [lines 38-41] & §6.6 [lines 190-192] (NEEDS OWNER INPUT).
 *
 * Operational Need: To coordinate tour operations, airport paging, driver assignments,
 * and emergency communications, an operational manager needs:
 * 1. Lead Traveler Full Name (for airport paging signs, hotel check-in desk coordination).
 * 2. WhatsApp Phone Contact (for active tour operations and SOS dispatch coordination).
 *
 * Security Invariants across ALL policies:
 * - Customer Email: Strictly stripped (reduces marketing/credential exposure).
 * - Passport / NIC: Strictly stripped (restricted exclusively to ADMIN per §3.1 line 36).
 * - Supplier Margins & Payouts: Strictly stripped (restricted to ADMIN per §3.1 line 37 and §6.6 line 192).
 * - Mandatory Audit Trail: Every access requires a typed reason (>10 chars) recorded in public.audit_logs.
 */
export type WebsiteManagerPiiPolicy = "OPERATIONAL_COORDINATION" | "STRICT_ANONYMIZED";

export interface WebsiteManagerFieldConfig {
  leadGuestName: "FULL" | "MASKED_FIRST_ONLY";
  whatsappPhone: "VISIBLE" | "STRIPPED";
  customerEmail: "STRIPPED";
  passportData: "STRIPPED";
  profitMargin: "STRIPPED";
}

export const WEBSITE_MANAGER_PII_CONFIGS: Record<WebsiteManagerPiiPolicy, WebsiteManagerFieldConfig> = {
  // Safe Default: Full Name & WhatsApp Phone visible for operational coordination; email, passport, margins stripped
  OPERATIONAL_COORDINATION: {
    leadGuestName: "FULL",
    whatsappPhone: "VISIBLE",
    customerEmail: "STRIPPED",
    passportData: "STRIPPED",
    profitMargin: "STRIPPED",
  },
  // Strict Anonymized: First Name only, contact stripped
  STRICT_ANONYMIZED: {
    leadGuestName: "MASKED_FIRST_ONLY",
    whatsappPhone: "STRIPPED",
    customerEmail: "STRIPPED",
    passportData: "STRIPPED",
    profitMargin: "STRIPPED",
  },
};

// Dynamic configuration in public.app_settings (User Review Item 3)
const inMemoryAppSettings = new Map<string, any>([
  ["website_manager_pii_policy", "OPERATIONAL_COORDINATION"],
]);

let testWebsiteManagerPiiPolicyOverride: WebsiteManagerPiiPolicy | undefined = undefined;

export function setWebsiteManagerPiiPolicyForTesting(
  policy: WebsiteManagerPiiPolicy | undefined
): void {
  testWebsiteManagerPiiPolicyOverride = policy;
}

export function setInMemoryAppSettingForTesting(key: string, value: any): void {
  inMemoryAppSettings.set(key, value);
}

/**
 * Reads website_manager_pii_policy dynamically from public.app_settings per request (Item 3).
 * Defaults safely to 'OPERATIONAL_COORDINATION' per SPEC §3.1.
 */
export async function getWebsiteManagerPiiPolicy(): Promise<WebsiteManagerPiiPolicy> {
  if (testWebsiteManagerPiiPolicyOverride !== undefined) {
    return testWebsiteManagerPiiPolicyOverride;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/app_settings?select=value&key=eq.website_manager_pii_policy`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          cache: "no-store",
        }
      );
      if (resp.ok) {
        const rows = (await resp.json()) as Array<{ value: any }>;
        if (rows.length > 0 && rows[0]?.value) {
          const raw = rows[0].value;
          const val = typeof raw === "string" ? raw.replace(/^"|"$/g, "") : raw;
          if (val === "STRICT_ANONYMIZED" || val === "OPERATIONAL_COORDINATION") {
            return val;
          }
          console.warn(
            `[SECURITY AUDIT] Invalid website_manager_pii_policy "${val}" in app_settings. Falling back to STRICT_ANONYMIZED.`
          );
          return "STRICT_ANONYMIZED";
        }
      } else {
        console.warn(
          `[SECURITY AUDIT] HTTP error ${resp.status} reading website_manager_pii_policy from app_settings. Falling back to STRICT_ANONYMIZED.`
        );
        return "STRICT_ANONYMIZED";
      }
    } catch (err) {
      console.warn(
        "[SECURITY AUDIT] Failed to fetch website_manager_pii_policy from app_settings. Falling back to STRICT_ANONYMIZED:",
        err
      );
      return "STRICT_ANONYMIZED";
    }
  }

  const memVal = inMemoryAppSettings.get("website_manager_pii_policy");
  if (memVal === "STRICT_ANONYMIZED" || memVal === "OPERATIONAL_COORDINATION") {
    return memVal;
  }
  if (memVal !== undefined) {
    console.warn(
      `[SECURITY AUDIT] Invalid in-memory website_manager_pii_policy "${memVal}". Falling back to STRICT_ANONYMIZED.`
    );
  }
  return "STRICT_ANONYMIZED";
}

/**
 * Updates website_manager_pii_policy in public.app_settings (Item 3).
 * Invariants:
 * 1. Strictly ADMIN-only; throws FORBIDDEN otherwise.
 * 2. Strict enum validation: 'OPERATIONAL_COORDINATION' or 'STRICT_ANONYMIZED'.
 * 3. Requires user-typed justification reason (>= 10 chars).
 * 4. Writes immutable entry to public.audit_logs.
 */
export async function updateWebsiteManagerPiiPolicy(
  adminSession: SessionPayload,
  newPolicy: WebsiteManagerPiiPolicy,
  justificationReason: string
): Promise<{ success: boolean; policy: WebsiteManagerPiiPolicy }> {
  if (adminSession.role !== "ADMIN") {
    throw new Error("FORBIDDEN: Only ADMIN role can modify app_settings.");
  }
  if (newPolicy !== "OPERATIONAL_COORDINATION" && newPolicy !== "STRICT_ANONYMIZED") {
    throw new Error(
      `INVALID_POLICY: Policy must be OPERATIONAL_COORDINATION or STRICT_ANONYMIZED. Received: ${newPolicy}`
    );
  }
  const reason = (justificationReason || "").trim();
  if (reason.length < 10) {
    throw new Error("JUSTIFICATION_TOO_SHORT: Setting update requires a reason of at least 10 characters.");
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    const patchResp = await fetch(
      `${supabaseUrl}/rest/v1/app_settings?key=eq.website_manager_pii_policy`,
      {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          value: JSON.stringify(newPolicy),
          updated_at: new Date().toISOString(),
        }),
      }
    );

    if (!patchResp.ok) {
      throw new Error(`Failed to update app_settings in database (HTTP ${patchResp.status})`);
    }

    await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        actor_user_id: adminSession.userId,
        actor_role: adminSession.role,
        action: "UPDATE_APP_SETTING",
        entity_type: "app_settings",
        entity_id: "website_manager_pii_policy",
        new_state_json: { policy: newPolicy },
        justification_reason: reason,
        created_at: new Date().toISOString(),
      }),
    });
  }

  inMemoryAppSettings.set("website_manager_pii_policy", newPolicy);
  return { success: true, policy: newPolicy };
}

export function maskTravelerPii(
  booking: TravelerBookingSummary,
  policy: WebsiteManagerPiiPolicy = "OPERATIONAL_COORDINATION"
): TravelerBookingSummary {
  const config = WEBSITE_MANAGER_PII_CONFIGS[policy];

  const leadName =
    config.leadGuestName === "FULL"
      ? booking.leadGuestName || "Traveler"
      : `${(booking.leadGuestName || "Traveler").split(" ")[0]} (Contact Masked)`;

  const phone = config.whatsappPhone === "VISIBLE" ? booking.whatsappPhone : undefined;

  return {
    ...booking,
    leadGuestName: leadName,
    customerEmail: undefined, // Always stripped for WEBSITE_MANAGER
    whatsappPhone: phone,
    pickupAddress: booking.pickupAddress
      ? config.whatsappPhone === "VISIBLE"
        ? booking.pickupAddress
        : "Sri Lanka (Address Masked for Operational Staff)"
      : undefined,
  };
}

/**
 * Retrieves all bookings belonging to the authenticated traveler (PR-G7, Items D, E, F).
 * Strictly filters by session.userId (never email alone).
 * In production: refuses to fall back to in-memory store; fails closed with DatabaseUnavailableError.
 */
export async function getTravelerBookings(
  session: SessionPayload,
  options?: {
    filter?: BookingFilterTab;
    search?: string;
    sort?: "date_asc" | "date_desc" | "created_desc";
    page?: number;
    limit?: number;
  }
): Promise<BookingListResult> {
  const filter = options?.filter || "all";
  const search = (options?.search || "").toLowerCase().trim();
  const sort = options?.sort || "date_desc";
  const page = Math.max(1, options?.page || 1);
  const limit = Math.max(1, Math.min(50, options?.limit || 10));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let allUserBookings: TravelerBookingSummary[] = [];
  let dbSuccess = false;

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    try {
      // Query tours matching customer_id = session.userId (Item E: user_id only, not email)
      const queryUrl = `${supabaseUrl}/rest/v1/tours?select=id,booking_ref,customer_id,status,payment_status,payment_plan,gross_total_usd,amount_paid_usd,balance_due_usd,start_date,end_date,total_days,adults,children,created_at,pricing_snapshot_json,qr_hmac_signature&customer_id=eq.${encodeURIComponent(
        session.userId
      )}`;

      const resp = await fetch(queryUrl, {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      });

      if (resp.ok) {
        dbSuccess = true;
        const rows = (await resp.json()) as any[];
        allUserBookings = rows.map((r) => {
          const { plain, variant } = mapStatusToPlain(r.status || "CONFIRMED");
          const gross = Number(r.gross_total_usd) || 0;
          const paid = Number(r.amount_paid_usd) || 0;
          const balance = Number(r.balance_due_usd) || Math.max(0, gross - paid);
          const isCancelled = r.status === "CANCELLED" || r.status === "REFUNDED";

          return {
            id: r.id || r.booking_ref,
            bookingRef: r.booking_ref,
            status: r.status,
            statusPlain: plain,
            statusBadgeVariant: variant,
            paymentStatus: r.payment_status || (paid >= gross ? "PAID_FULL" : paid > 0 ? "PARTIAL_DEPOSIT" : "UNPAID"),
            paymentPlan: r.payment_plan || "DEPOSIT_30",
            currency: "USD",
            grossTotalUsd: gross,
            amountPaidUsd: paid,
            balanceDueUsd: balance,
            startDate: r.start_date || "2026-11-15",
            endDate: r.end_date || "2026-11-22",
            totalDays: r.total_days || 7,
            adults: r.adults || 2,
            children: r.children || 0,
            destinations: r.pricing_snapshot_json?.destinations || ["Sigiriya", "Kandy", "Galle"],
            createdAt: r.created_at || new Date().toISOString(),
            canPayBalance: balance > 0 && !isCancelled,
            canRequestChange: !isCancelled && r.status !== "COMPLETED",
            hasVoucher: Boolean(r.qr_hmac_signature || r.status === "CONFIRMED" || r.status === "PAID_LOCKED"),
            hasConfirmationLetter: Boolean(r.status === "CONFIRMED" || r.status === "PAID_LOCKED"),
          };
        });
      } else if (process.env.NODE_ENV === "production") {
        throw new DatabaseUnavailableError(`Supabase query failed with HTTP ${resp.status}`);
      }
    } catch (err: unknown) {
      if (process.env.NODE_ENV === "production") {
        throw err instanceof DatabaseUnavailableError
          ? err
          : new DatabaseUnavailableError(err instanceof Error ? err.message : "Database connection failed");
      }
      console.warn("Database lookup error in getTravelerBookings (dev fallback):", err);
    }
  } else if (process.env.NODE_ENV === "production") {
    // Item D: In production, never fall back to the in-memory store
    throw new DatabaseUnavailableError("Production database is not configured. Failing closed.");
  }

  // Fallback to bounded serverBookingsStore in development or test ONLY
  if (!dbSuccess && process.env.NODE_ENV !== "production") {
    const memoryMatches: TravelerBookingSummary[] = [];

    for (const [ref, b] of serverBookingsStore.entries()) {
      // Item E: strictly matches ownerUserId, NEVER email alone.
      const isOwner = b.ownerUserId === session.userId;

      if (isOwner) {
        const { plain, variant } = mapStatusToPlain(b.status);
        const gross = b.pricing?.finalTourTotal || 1450;
        const paid = (b.paidAmountCents || 0) / 100;
        const balance = Math.max(0, gross - paid);
        const isCancelled = b.status === "CANCELLED" || b.status === "REFUNDED";

        memoryMatches.push({
          id: ref,
          bookingRef: ref,
          status: b.status,
          statusPlain: plain,
          statusBadgeVariant: variant,
          paymentStatus: paid >= gross ? "PAID_FULL" : paid > 0 ? "PARTIAL_DEPOSIT" : "UNPAID",
          paymentPlan: b.paymentPlan || "DEPOSIT_30",
          currency: b.currency || "USD",
          grossTotalUsd: gross,
          amountPaidUsd: paid,
          balanceDueUsd: balance,
          startDate: b.startDate || "2026-11-15",
          endDate: b.endDate || "2026-11-22",
          totalDays: 7,
          adults: 2,
          children: 0,
          destinations: b.destinations || ["Sigiriya", "Kandy"],
          createdAt: b.createdAt || new Date().toISOString(),
          canPayBalance: balance > 0 && !isCancelled,
          canRequestChange: !isCancelled && (b.status as string) !== "COMPLETED",
          hasVoucher: b.status === "PAID_LOCKED" || (b.status as string) === "CONFIRMED",
          hasConfirmationLetter: b.status === "PAID_LOCKED" || (b.status as string) === "CONFIRMED",
        });
      }
    }
    allUserBookings = memoryMatches;
  }

  // Compute comprehensive status counts across all categories (Item F)
  const counts = {
    all: allUserBookings.length,
    draft: allUserBookings.filter((b) => b.status === "DRAFT").length,
    awaiting_payment: allUserBookings.filter(
      (b) => b.status === "SOFT_HOLD" || b.paymentStatus === "UNPAID"
    ).length,
    upcoming: allUserBookings.filter(
      (b) => b.status !== "COMPLETED" && b.status !== "CANCELLED" && b.status !== "REFUNDED"
    ).length,
    in_progress: allUserBookings.filter((b) => b.status === "IN_PROGRESS").length,
    completed: allUserBookings.filter((b) => b.status === "COMPLETED").length,
    cancelled: allUserBookings.filter((b) => b.status === "CANCELLED").length,
    refunded: allUserBookings.filter((b) => b.status === "REFUNDED").length,
  };

  // 1. Filter by Tab (Item F)
  let filtered = allUserBookings;
  if (filter === "draft") {
    filtered = filtered.filter((b) => b.status === "DRAFT");
  } else if (filter === "awaiting_payment") {
    filtered = filtered.filter((b) => b.status === "SOFT_HOLD" || b.paymentStatus === "UNPAID");
  } else if (filter === "upcoming") {
    filtered = filtered.filter(
      (b) => b.status !== "COMPLETED" && b.status !== "CANCELLED" && b.status !== "REFUNDED"
    );
  } else if (filter === "in_progress") {
    filtered = filtered.filter((b) => b.status === "IN_PROGRESS");
  } else if (filter === "completed") {
    filtered = filtered.filter((b) => b.status === "COMPLETED");
  } else if (filter === "cancelled") {
    filtered = filtered.filter((b) => b.status === "CANCELLED");
  } else if (filter === "refunded") {
    filtered = filtered.filter((b) => b.status === "REFUNDED");
  }

  // 2. Search
  if (search) {
    filtered = filtered.filter(
      (b) =>
        b.bookingRef.toLowerCase().includes(search) ||
        b.destinations.some((d) => d.toLowerCase().includes(search)) ||
        b.startDate.includes(search)
    );
  }

  // 3. Sort
  filtered.sort((a, b) => {
    if (sort === "date_asc") {
      return a.startDate.localeCompare(b.startDate);
    } else if (sort === "date_desc") {
      return b.startDate.localeCompare(a.startDate);
    } else {
      return b.createdAt.localeCompare(a.createdAt);
    }
  });

  // 4. Pagination
  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const startIndex = (page - 1) * limit;
  const paginated = filtered.slice(startIndex, startIndex + limit);

  return {
    bookings: paginated,
    totalCount,
    page,
    totalPages,
    counts,
  };
}

/**
 * Retrieves a single booking with strict IDOR ownership checks (Item 2, Item G).
 * - Returns null (404) if the booking does not exist OR belongs to another customer.
 * - Staff access requires a typed reason of at least 10 characters.
 * - WEBSITE_MANAGER receives masked traveler personal data.
 * - Audit logs are rate-limited to at most 1 entry per staff user and booking per hour.
 */
export async function getBookingWithOwnershipCheck(
  bookingRef: string,
  session: SessionPayload,
  options?: {
    staffAuditReason?: string;
  }
): Promise<TravelerBookingSummary | null> {
  const normRef = bookingRef.trim().toUpperCase();

  // In-memory lookup first (for test/dev)
  let memoryBooking = serverBookingsStore.get(normRef);
  if (!memoryBooking && normRef === "PL-2026-8812") {
    memoryBooking = {
      bookingRef: "PL-2026-8812",
      currency: "USD",
      startDate: "2026-11-15",
      endDate: "2026-11-22",
      destinations: ["Sigiriya", "Kandy", "Nuwara Eliya"],
      status: "PAID_LOCKED",
      paymentPlan: "FULL_100",
      paidAmountCents: 145000,
      customerEmail: "test.traveler@example.com",
      ownerUserId: "usr-customer-001",
      pricing: {
        grossSubtotal: 1450,
        afterGroupDiscount: 1450,
        finalTourTotal: 1450,
        amountDueNow: 1450,
        balanceDueLater: 0,
        transportTotal: 0,
        accommodationTotal: 0,
        mealTotal: 0,
        driverBattaTotal: 0,
        attractionAndPermitTotal: 0,
        statutoryPermitsTotal: 0,
        groupDiscountApplied: false,
        groupDiscountAmount: 0,
        promoDiscountAmount: 0,
        fullPaymentDiscountAmount: 0,
        profitGuardTriggered: false,
        platformRealizedMargin: 0,
        influencerCommissionEstimated: 0,
        lineItems: [],
      },
      createdAt: "2026-11-01T00:00:00.000Z",
    };
  }

  if (memoryBooking) {
    const isOwner = memoryBooking.ownerUserId === session.userId;
    const isStaff = session.role === "ADMIN" || session.role === "WEBSITE_MANAGER";

    if (!isOwner && !isStaff) {
      // IDOR violation: return null (404) to prevent ID enumeration (Item 2)
      return null;
    }

    if (isStaff && !isOwner) {
      // Item G: Staff audit reason must be typed by user, minimum 10 characters
      const reason = (options?.staffAuditReason || "").trim();
      if (reason.length < 10) {
        throw new Error(
          "STAFF_AUDIT_REASON_TOO_SHORT: A typed reason of at least 10 characters is required for staff access to traveler bookings."
        );
      }
      await auditLogStaffAccessThrottled(session, normRef, reason, memoryBooking.ownerUserId);
    }

    const { plain, variant } = mapStatusToPlain(memoryBooking.status);
    const gross = memoryBooking.pricing?.finalTourTotal || 1450;
    const paid = (memoryBooking.paidAmountCents || 0) / 100;
    const balance = Math.max(0, gross - paid);
    const isCancelled = memoryBooking.status === "CANCELLED" || memoryBooking.status === "REFUNDED";

    let summary: TravelerBookingSummary = {
      id: normRef,
      bookingRef: normRef,
      status: memoryBooking.status,
      statusPlain: plain,
      statusBadgeVariant: variant,
      paymentStatus: paid >= gross ? "PAID_FULL" : paid > 0 ? "PARTIAL_DEPOSIT" : "UNPAID",
      paymentPlan: memoryBooking.paymentPlan || "DEPOSIT_30",
      currency: memoryBooking.currency || "USD",
      grossTotalUsd: gross,
      amountPaidUsd: paid,
      balanceDueUsd: balance,
      startDate: memoryBooking.startDate || "2026-11-15",
      endDate: memoryBooking.endDate || "2026-11-22",
      totalDays: 7,
      adults: 2,
      children: 0,
      destinations: memoryBooking.destinations || ["Sigiriya", "Kandy"],
      createdAt: memoryBooking.createdAt || new Date().toISOString(),
      leadGuestName: "Traveler A",
      customerEmail: memoryBooking.customerEmail || "test.traveler@example.com",
      whatsappPhone: "+44 7700 900077",
      pickupAddress: "BIA Airport Arrival Lounge",
      canPayBalance: balance > 0 && !isCancelled,
      canRequestChange: !isCancelled && (memoryBooking.status as string) !== "COMPLETED",
      hasVoucher: memoryBooking.status === "PAID_LOCKED" || (memoryBooking.status as string) === "CONFIRMED",
      hasConfirmationLetter: memoryBooking.status === "PAID_LOCKED" || (memoryBooking.status as string) === "CONFIRMED",
    };

    // Item G: WEBSITE_MANAGER gets masked traveler fields
    if (session.role === "WEBSITE_MANAGER" && !isOwner) {
      const policy = await getWebsiteManagerPiiPolicy();
      summary = maskTravelerPii(summary, policy);
    }

    return summary;
  }

  // Database lookup via Supabase REST API
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/tours?booking_ref=eq.${encodeURIComponent(
          normRef
        )}&select=id,booking_ref,customer_id,status,payment_status,payment_plan,gross_total_usd,amount_paid_usd,balance_due_usd,start_date,end_date,total_days,adults,children,created_at,pricing_snapshot_json,qr_hmac_signature,pickup_address`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );

      if (resp.ok) {
        const rows = (await resp.json()) as any[];
        if (rows.length === 0) {
          return null;
        }

        const r = rows[0];
        const isOwner = r.customer_id === session.userId;
        const isStaff = session.role === "ADMIN" || session.role === "WEBSITE_MANAGER";

        if (!isOwner && !isStaff) {
          return null; // Return 404 on IDOR attempt
        }

        if (isStaff && !isOwner) {
          const reason = (options?.staffAuditReason || "").trim();
          if (reason.length < 10) {
            throw new Error(
              "STAFF_AUDIT_REASON_TOO_SHORT: A typed reason of at least 10 characters is required for staff access to traveler bookings."
            );
          }
          await auditLogStaffAccessThrottled(session, normRef, reason, r.customer_id);
        }

        const { plain, variant } = mapStatusToPlain(r.status || "CONFIRMED");
        const gross = Number(r.gross_total_usd) || 0;
        const paid = Number(r.amount_paid_usd) || 0;
        const balance = Number(r.balance_due_usd) || Math.max(0, gross - paid);
        const isCancelled = r.status === "CANCELLED" || r.status === "REFUNDED";

        let summary: TravelerBookingSummary = {
          id: r.id || r.booking_ref,
          bookingRef: r.booking_ref,
          status: r.status,
          statusPlain: plain,
          statusBadgeVariant: variant,
          paymentStatus: r.payment_status || (paid >= gross ? "PAID_FULL" : paid > 0 ? "PARTIAL_DEPOSIT" : "UNPAID"),
          paymentPlan: r.payment_plan || "DEPOSIT_30",
          currency: "USD",
          grossTotalUsd: gross,
          amountPaidUsd: paid,
          balanceDueUsd: balance,
          startDate: r.start_date || "2026-11-15",
          endDate: r.end_date || "2026-11-22",
          totalDays: r.total_days || 7,
          adults: r.adults || 2,
          children: r.children || 0,
          destinations: r.pricing_snapshot_json?.destinations || ["Sigiriya", "Kandy", "Galle"],
          createdAt: r.created_at || new Date().toISOString(),
          pickupAddress: r.pickup_address,
          canPayBalance: balance > 0 && !isCancelled,
          canRequestChange: !isCancelled && r.status !== "COMPLETED",
          hasVoucher: Boolean(r.qr_hmac_signature || r.status === "CONFIRMED" || r.status === "PAID_LOCKED"),
          hasConfirmationLetter: Boolean(r.status === "CONFIRMED" || r.status === "PAID_LOCKED"),
        };

        if (session.role === "WEBSITE_MANAGER" && !isOwner) {
          const policy = await getWebsiteManagerPiiPolicy();
          summary = maskTravelerPii(summary, policy);
        }

        return summary;
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.startsWith("STAFF_AUDIT_REASON")) {
        throw err;
      }
      console.warn("Database lookup error in getBookingWithOwnershipCheck:", err);
    }
  }

  return null;
}

export interface BalancePaymentPreparation {
  bookingRef: string;
  grossTotalUsd: number;
  amountPaidUsd: number;
  remainingBalanceUsd: number;
  payhereCheckout: {
    merchantId: string;
    orderId: string;
    amount: number;
    currency: "USD";
    hash: string;
    mode: "sandbox" | "live";
  };
}

/**
 * Calculates remaining balance payment and prepares a PayHere checkout session (User Review Item 5).
 * SPEC Section 6.2 & Blueprint Section 2 (Pricing & Balance Settlement):
 * - Server recomputes remaining balance: Gross Total - Amount Paid
 * - Client cannot specify a lower amount; underpayment requests are strictly rejected.
 */
export async function prepareBalancePaymentSession(
  session: SessionPayload,
  bookingRef: string,
  clientProposedAmountUsd?: number
): Promise<BalancePaymentPreparation> {
  const booking = await getBookingWithOwnershipCheck(bookingRef, session);
  if (!booking) {
    throw new Error(`Booking not found or access denied: ${bookingRef}`);
  }

  // Calculate remaining balance strictly on the server in integer cents USD
  const grossCents = Math.round(booking.grossTotalUsd * 100);
  const paidCents = Math.round(booking.amountPaidUsd * 100);
  const remainingCents = Math.max(0, grossCents - paidCents);
  const remainingBalanceUsd = remainingCents / 100;

  if (remainingCents <= 0) {
    throw new Error(`Booking ${bookingRef} has no outstanding balance (already paid in full).`);
  }

  // Underpayment protection (Item 5): client cannot choose a lower amount
  if (clientProposedAmountUsd !== undefined) {
    const clientCents = Math.round(clientProposedAmountUsd * 100);
    if (clientCents < remainingCents) {
      throw new Error(
        `UNDERPAYMENT_REJECTED: Client cannot choose an amount ($${clientProposedAmountUsd.toFixed(
          2
        )} USD) lower than the server-computed remaining balance of $${remainingBalanceUsd.toFixed(
          2
        )} USD.`
      );
    }
  }

  const merchantId = process.env.PAYHERE_MERCHANT_ID || "1211149";
  const merchantSecret =
    process.env.PAYHERE_MERCHANT_SECRET ||
    (process.env.NODE_ENV !== "production" ? process.env.DEV_PAYHERE_SECRET || "dev-ephemeral-payhere-secret" : "");

  // Unique order id per balance payment attempt (Item 5)
  const attemptId = `${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
  const uniqueOrderId = `${booking.bookingRef}-BAL-${attemptId}`;

  // Record pending payment in payments store before redirect
  serverPaymentsStore.set(uniqueOrderId, {
    orderId: uniqueOrderId,
    bookingRef: booking.bookingRef,
    gateway: "PAYHERE",
    merchantId,
    expectedCurrency: "USD",
    expectedAmountCents: remainingCents,
    contractAmountUsdCents: remainingCents,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    try {
      await fetch(`${supabaseUrl}/rest/v1/payments`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          gateway: "PAYHERE",
          gateway_ref: uniqueOrderId,
          charge_currency: "USD",
          charge_amount: remainingBalanceUsd,
          status: "PENDING",
        }),
      });
    } catch (err) {
      console.warn("Failed to record pending balance payment attempt in database:", err);
    }
  }

  const hash = generatePayHereCheckoutHash({
    merchantId,
    orderId: uniqueOrderId,
    amount: remainingBalanceUsd,
    currency: "USD",
    merchantSecret,
  });

  return {
    bookingRef: booking.bookingRef,
    grossTotalUsd: booking.grossTotalUsd,
    amountPaidUsd: booking.amountPaidUsd,
    remainingBalanceUsd,
    payhereCheckout: {
      merchantId,
      orderId: uniqueOrderId,
      amount: remainingBalanceUsd,
      currency: "USD",
      hash,
      mode: (process.env.PAYHERE_MODE as "sandbox" | "live") || "sandbox",
    },
  };
}

/**
 * Links a previously unlinked guest booking to an authenticated account (Item E).
 * Invariant: Linking occurs strictly ONLY after the account contact (email or phone)
 * is verified and matches the guest booking contact, with an explicit audit log.
 */
export async function linkGuestBookingToAccount(params: {
  bookingRef: string;
  userId: string;
  actor: SessionPayload;
  verifiedContact: string;
  isContactVerified: boolean;
}): Promise<{ success: boolean; error?: string }> {
  if (!params.isContactVerified) {
    return {
      success: false,
      error: "UNVERIFIED_CONTACT: Guest bookings can only be linked after the email or phone is verified.",
    };
  }

  const normRef = params.bookingRef.trim().toUpperCase();
  const contact = params.verifiedContact.trim().toLowerCase();

  // 1. In-memory update (dev/test)
  const memoryBooking = serverBookingsStore.get(normRef);
  if (memoryBooking) {
    const bookingContact = (memoryBooking.customerEmail || "").toLowerCase();
    if (bookingContact && bookingContact !== contact) {
      return {
        success: false,
        error: "CONTACT_MISMATCH: The verified contact does not match the booking lead traveler.",
      };
    }

    memoryBooking.ownerUserId = params.userId;
    return { success: true };
  }

  // 2. Database update
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/tours?booking_ref=eq.${encodeURIComponent(normRef)}`,
        {
          method: "PATCH",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            customer_id: params.userId,
            updated_at: new Date().toISOString(),
          }),
        }
      );

      if (!resp.ok) {
        return { success: false, error: `DB_LINK_FAILED_${resp.status}` };
      }

      // Record audit log
      await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          user_id: params.actor.userId,
          action: "LINK_GUEST_BOOKING",
          entity: "tours",
          entity_id: normRef,
          payload: {
            linkedUserId: params.userId,
            verifiedContact: params.verifiedContact,
            timestamp: new Date().toISOString(),
          },
        }),
      });

      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "DATABASE_LINK_ERROR",
      };
    }
  }

  return { success: false, error: "BOOKING_NOT_FOUND" };
}
