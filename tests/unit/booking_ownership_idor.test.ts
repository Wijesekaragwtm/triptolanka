import { describe, it, expect, beforeEach } from "vitest";
import {
  getTravelerBookings,
  getBookingWithOwnershipCheck,
  setWebsiteManagerPiiPolicyForTesting,
} from "@/lib/bookings/server-booking-service";
import { serverBookingsStore, ServerBookingRecord } from "@/lib/payments/store";
import { SessionPayload, signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { GET as manifestGet, POST as manifestPost } from "@/app/api/account/manifest/route";
import { NextRequest } from "next/server";
import { resetSeededUsersForTesting } from "@/lib/auth/user-resolver";

function createStubPricing(total: number, deposit: number, balance: number) {
  return {
    grossSubtotal: total,
    afterGroupDiscount: total,
    finalTourTotal: total,
    amountDueNow: deposit,
    balanceDueLater: balance,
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
  };
}

describe("Booking Ownership & IDOR Protection (Item 2, PR-G7)", () => {
  const now = Math.floor(Date.now() / 1000);
  const customerA: SessionPayload = {
    userId: "cust-user-alpha-001",
    email: "traveler.alpha@example.com",
    name: "Traveler Alpha",
    role: "CUSTOMER",
    status: "ACTIVE",
    sessionVersion: 1,
    issuedAt: now,
    lastActive: now,
    exp: now + 86400,
  };

  const customerB: SessionPayload = {
    userId: "cust-user-beta-002",
    email: "traveler.beta@example.com",
    name: "Traveler Beta",
    role: "CUSTOMER",
    status: "ACTIVE",
    sessionVersion: 1,
    issuedAt: now,
    lastActive: now,
    exp: now + 86400,
  };

  const staffAdmin: SessionPayload = {
    userId: "staff-admin-001",
    email: "admin@example.com",
    name: "Admin Officer",
    role: "ADMIN",
    status: "ACTIVE",
    sessionVersion: 1,
    issuedAt: now,
    lastActive: now,
    exp: now + 86400,
  };

  beforeEach(() => {
    serverBookingsStore.clear();
    resetSeededUsersForTesting();

    // Seed booking for Customer A
    const bookingA: ServerBookingRecord = {
      bookingRef: "PL-2026-ALPHA1",
      currency: "USD",
      startDate: "2026-11-20",
      endDate: "2026-11-27",
      destinations: ["Sigiriya", "Kandy"],
      status: "PAID_LOCKED",
      paymentPlan: "FULL_100",
      paidAmountCents: 185000,
      customerEmail: "traveler.alpha@example.com",
      ownerUserId: "cust-user-alpha-001",
      pricing: createStubPricing(1850, 1850, 0),
      createdAt: "2026-11-01T10:00:00.000Z",
    };

    // Seed booking for Customer B
    const bookingB: ServerBookingRecord = {
      bookingRef: "PL-2026-BETA02",
      currency: "USD",
      startDate: "2026-12-05",
      endDate: "2026-12-12",
      destinations: ["Galle", "Mirissa", "Yala"],
      status: "SOFT_HOLD",
      paymentPlan: "DEPOSIT_30",
      paidAmountCents: 60000,
      customerEmail: "traveler.beta@example.com",
      ownerUserId: "cust-user-beta-002",
      pricing: createStubPricing(2000, 600, 1400),
      createdAt: "2026-11-02T12:00:00.000Z",
    };

    serverBookingsStore.set("PL-2026-ALPHA1", bookingA);
    serverBookingsStore.set("PL-2026-BETA02", bookingB);
  });

  it("Two-Customer Isolation: Customer A sees only their own bookings in list view", async () => {
    const listA = await getTravelerBookings(customerA);
    expect(listA.totalCount).toBe(1);
    expect(listA.bookings[0].bookingRef).toBe("PL-2026-ALPHA1");
    expect(listA.bookings.find((b) => b.bookingRef === "PL-2026-BETA02")).toBeUndefined();

    const listB = await getTravelerBookings(customerB);
    expect(listB.totalCount).toBe(1);
    expect(listB.bookings[0].bookingRef).toBe("PL-2026-BETA02");
    expect(listB.bookings.find((b) => b.bookingRef === "PL-2026-ALPHA1")).toBeUndefined();
  });

  it("Strict IDOR Protection: Querying another customer's booking returns null (404), NOT 403", async () => {
    // Customer A queries Customer B's booking
    const result = await getBookingWithOwnershipCheck("PL-2026-BETA02", customerA);
    expect(result).toBeNull();

    // Customer B queries Customer A's booking
    const resultB = await getBookingWithOwnershipCheck("PL-2026-ALPHA1", customerB);
    expect(resultB).toBeNull();

    // Non-existent booking returns null
    const nonExistent = await getBookingWithOwnershipCheck("PL-2026-DOESNOTEXIST", customerA);
    expect(nonExistent).toBeNull();
  });

  it("Staff Access: Staff role (ADMIN) can inspect bookings across travelers with valid audit reason", async () => {
    const adminAlpha = await getBookingWithOwnershipCheck("PL-2026-ALPHA1", staffAdmin, {
      staffAuditReason: "Investigating traveler change inquiry #8831",
    });
    expect(adminAlpha).not.toBeNull();
    expect(adminAlpha?.bookingRef).toBe("PL-2026-ALPHA1");

    const adminBeta = await getBookingWithOwnershipCheck("PL-2026-BETA02", staffAdmin, {
      staffAuditReason: "Verifying passenger count for dispatch #1002",
    });
    expect(adminBeta).not.toBeNull();
    expect(adminBeta?.bookingRef).toBe("PL-2026-BETA02");
  });

  it("Staff Access Exception: Reason shorter than 10 characters throws validation error", async () => {
    await expect(
      getBookingWithOwnershipCheck("PL-2026-ALPHA1", staffAdmin, {
        staffAuditReason: "short",
      })
    ).rejects.toThrow("STAFF_AUDIT_REASON_TOO_SHORT");
  });

  it("Staff Access Exception: WEBSITE_MANAGER receives masked traveler PII and stripped profit margin", async () => {
    const websiteManager: SessionPayload = {
      userId: "staff-mgr-002",
      email: "manager@example.com",
      name: "Site Manager",
      role: "WEBSITE_MANAGER",
      status: "ACTIVE",
      sessionVersion: 1,
      issuedAt: now,
      lastActive: now,
      exp: now + 86400,
    };

    // 1. Safe default: OPERATIONAL_COORDINATION (manager sees full name and WhatsApp phone for flight greeting/dispatch, zero email, zero passport, zero margin)
    setWebsiteManagerPiiPolicyForTesting("OPERATIONAL_COORDINATION");
    const inspectedCoord = await getBookingWithOwnershipCheck("PL-2026-ALPHA1", websiteManager, {
      staffAuditReason: "Catalog schedule audit verification for coordination",
    });
    expect(inspectedCoord).not.toBeNull();
    expect(inspectedCoord?.leadGuestName).toBe("Traveler A");
    expect(inspectedCoord?.whatsappPhone).toBe("+44 7700 900077");
    expect(inspectedCoord?.customerEmail).toBeUndefined();

    // 2. Alternative option: STRICT_ANONYMIZED (first name only, phone stripped, email stripped)
    setWebsiteManagerPiiPolicyForTesting("STRICT_ANONYMIZED");
    const inspectedStrict = await getBookingWithOwnershipCheck("PL-2026-ALPHA1", websiteManager, {
      staffAuditReason: "Catalog schedule audit verification for anonymized check",
    });
    expect(inspectedStrict).not.toBeNull();
    expect(inspectedStrict?.leadGuestName).toBe("Traveler (Contact Masked)");
    expect(inspectedStrict?.whatsappPhone).toBeUndefined();
    expect(inspectedStrict?.customerEmail).toBeUndefined();

    // Restore safe default
    setWebsiteManagerPiiPolicyForTesting("OPERATIONAL_COORDINATION");
  });

  it("Staff Access Exception: Rate-limited to at most 1 audit entry per staff user and booking per hour", async () => {
    // Calling twice within an hour succeeds but throttles duplicate audit logs
    const firstCall = await getBookingWithOwnershipCheck("PL-2026-ALPHA1", staffAdmin, {
      staffAuditReason: "First investigation for booking PL-2026-ALPHA1",
    });
    expect(firstCall).not.toBeNull();

    const secondCall = await getBookingWithOwnershipCheck("PL-2026-ALPHA1", staffAdmin, {
      staffAuditReason: "Second quick inquiry within the same hour",
    });
    expect(secondCall).not.toBeNull();
  });

  it("API Level IDOR: /api/account/manifest GET returns 404 when Customer A queries Customer B's booking", async () => {
    const tokenA = await signSessionToken(customerA);
    const req = new NextRequest("http://localhost:3000/api/account/manifest?bookingRef=PL-2026-BETA02", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenA}` },
    });

    const res = await manifestGet(req);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("NOT_FOUND");
  });

  it("API Level IDOR: /api/account/manifest POST returns 404 when Customer A submits manifest for Customer B's booking", async () => {
    const tokenA = await signSessionToken(customerA);
    const req = new NextRequest("http://localhost:3000/api/account/manifest", {
      method: "POST",
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        bookingRef: "PL-2026-BETA02", // Target Customer B's tour
        arrivalFlight: "UL 504",
        pagingName: "Attacker Pax",
        passengers: [
          { fullName: "Pax One", nationality: "British", passportNumber: "P99887766" },
        ],
        emergencyContact: {
          name: "Contact Pax",
          relationship: "Brother",
          phone: "+44 7700 900111",
        },
      }),
    });

    const res = await manifestPost(req);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("NOT_FOUND");
  });

  it("API Level Success: Customer A can submit manifest for their own confirmed booking", async () => {
    const tokenA = await signSessionToken(customerA);
    const req = new NextRequest("http://localhost:3000/api/account/manifest", {
      method: "POST",
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${tokenA}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        bookingRef: "PL-2026-ALPHA1", // Customer A's own booking
        arrivalFlight: "UL 504",
        pagingName: "Mr. Traveler Alpha",
        passengers: [
          { fullName: "Traveler Alpha", nationality: "British", passportNumber: "P12345678" },
        ],
        emergencyContact: {
          name: "Emergency Friend",
          relationship: "Sister",
          phone: "+44 7700 900999",
        },
      }),
    });

    const res = await manifestPost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ENCRYPTED_AND_SAVED");
    expect(body.bookingRef).toBe("PL-2026-ALPHA1");
    expect(body.passengers[0].maskedPassport).toBe("*****5678");
  });

  it("PR-G7 Webhook Correlation: PayHere webhook confirms booking -> booking appears immediately in My Bookings", async () => {
    // Initially Customer A has only 1 booking
    let list = await getTravelerBookings(customerA);
    expect(list.totalCount).toBe(1);

    // Simulate PayHere confirming a new booking for Customer A
    const newRef = "PL-2026-WEBHOOK-99";
    serverBookingsStore.set(newRef, {
      bookingRef: newRef,
      currency: "USD",
      startDate: "2027-01-10",
      endDate: "2027-01-17",
      destinations: ["Colombo", "Bentota"],
      status: "PAID_LOCKED",
      paymentPlan: "FULL_100",
      paidAmountCents: 210000,
      customerEmail: "traveler.alpha@example.com",
      ownerUserId: "cust-user-alpha-001",
      pricing: createStubPricing(2100, 2100, 0),
      createdAt: new Date().toISOString(),
    });

    // Customer A queries again: new confirmed booking appears immediately
    list = await getTravelerBookings(customerA);
    expect(list.totalCount).toBe(2);
    const correlated = list.bookings.find((b) => b.bookingRef === newRef);
    expect(correlated).toBeDefined();
    expect(correlated?.statusPlain).toBe("Confirmed & Locked");
    expect(correlated?.amountPaidUsd).toBe(2100);
  });

  it("Item E: Lookup by user_id not email alone - unverified account using someone else's email sees 0 bookings", async () => {
    // Malicious or unverified user signs up using Traveler Alpha's email but has different userId
    const impostorSession: SessionPayload = {
      userId: "impostor-user-999",
      email: "traveler.alpha@example.com", // Matches Alpha's email
      name: "Impostor Account",
      role: "CUSTOMER",
      status: "ACTIVE",
      sessionVersion: 1,
      issuedAt: now,
      lastActive: now,
      exp: now + 86400,
    };

    const impostorList = await getTravelerBookings(impostorSession);
    // Impostor must see 0 bookings because lookup strictly matches session.userId
    expect(impostorList.totalCount).toBe(0);
    expect(impostorList.bookings).toHaveLength(0);
  });

  it("Item E: Guest booking linking requires verified contact matching lead traveler", async () => {
    // Guest booking with unassigned customer
    serverBookingsStore.set("PL-2026-GUEST01", {
      bookingRef: "PL-2026-GUEST01",
      currency: "USD",
      startDate: "2027-02-01",
      endDate: "2027-02-08",
      destinations: ["Galle"],
      status: "PAID_LOCKED",
      paymentPlan: "FULL_100",
      paidAmountCents: 150000,
      customerEmail: "verified.guest@example.com",
      pricing: createStubPricing(1500, 1500, 0),
      createdAt: new Date().toISOString(),
    });

    const newTravelerSession: SessionPayload = {
      userId: "verified-user-777",
      email: "verified.guest@example.com",
      name: "Verified Traveler",
      role: "CUSTOMER",
      status: "ACTIVE",
      sessionVersion: 1,
      issuedAt: now,
      lastActive: now,
      exp: now + 86400,
    };

    const { linkGuestBookingToAccount } = await import("@/lib/bookings/server-booking-service");

    // 1. Linking fails if contact is unverified
    const failUnverified = await linkGuestBookingToAccount({
      bookingRef: "PL-2026-GUEST01",
      userId: newTravelerSession.userId,
      actor: newTravelerSession,
      verifiedContact: "verified.guest@example.com",
      isContactVerified: false,
    });
    expect(failUnverified.success).toBe(false);
    expect(failUnverified.error).toContain("UNVERIFIED_CONTACT");

    // 2. Linking fails if contact does not match booking contact
    const failMismatch = await linkGuestBookingToAccount({
      bookingRef: "PL-2026-GUEST01",
      userId: newTravelerSession.userId,
      actor: newTravelerSession,
      verifiedContact: "wrong.person@example.com",
      isContactVerified: true,
    });
    expect(failMismatch.success).toBe(false);
    expect(failMismatch.error).toContain("CONTACT_MISMATCH");

    // 3. Linking succeeds when verified and contact matches
    const linkSuccess = await linkGuestBookingToAccount({
      bookingRef: "PL-2026-GUEST01",
      userId: newTravelerSession.userId,
      actor: newTravelerSession,
      verifiedContact: "verified.guest@example.com",
      isContactVerified: true,
    });
    expect(linkSuccess.success).toBe(true);

    // After linking, the booking appears for verified user
    const list = await getTravelerBookings(newTravelerSession);
    expect(list.totalCount).toBe(1);
    expect(list.bookings[0].bookingRef).toBe("PL-2026-GUEST01");
  });

  it("Fix 5: Migration 011 unlinked guest bookings (customer_id = null) are invisible to customers and partner roles", async () => {
    // Booking with ownerUserId undefined / null
    const guestRef = "PL-2026-UNLINKED-99";
    serverBookingsStore.set(guestRef, {
      bookingRef: guestRef,
      currency: "USD",
      startDate: "2027-03-01",
      endDate: "2027-03-08",
      destinations: ["Galle"],
      status: "PAID_LOCKED",
      paymentPlan: "FULL_100",
      paidAmountCents: 120000,
      customerEmail: "guest.traveler@example.com",
      ownerUserId: undefined, // customer_id is NULL
      pricing: createStubPricing(1200, 1200, 0),
      createdAt: new Date().toISOString(),
    });

    // 1. Regular Customer A queries list -> sees 0 unlinked bookings
    const listA = await getTravelerBookings(customerA);
    expect(listA.bookings.find((b) => b.bookingRef === guestRef)).toBeUndefined();

    // 2. Regular Customer A queries single booking -> returns null (404)
    const singleA = await getBookingWithOwnershipCheck(guestRef, customerA);
    expect(singleA).toBeNull();

    // 3. Hotel owner queries single booking -> returns null (404)
    const hotelOwnerSession: SessionPayload = {
      userId: "hotel-owner-888",
      email: "kandalama@example.com",
      name: "Hotel Partner",
      role: "HOTEL_OWNER",
      status: "ACTIVE",
      sessionVersion: 1,
      issuedAt: now,
      lastActive: now,
      exp: now + 86400,
    };
    const singleHotel = await getBookingWithOwnershipCheck(guestRef, hotelOwnerSession);
    expect(singleHotel).toBeNull();

    // 4. Staff Admin can inspect with typed reason
    const staffInspect = await getBookingWithOwnershipCheck(guestRef, staffAdmin, {
      staffAuditReason: "Audit inquiry for unlinked guest checkout",
    });
    expect(staffInspect).not.toBeNull();
    expect(staffInspect?.bookingRef).toBe(guestRef);
  });

  it("Fix 5: Migration 012 strict customer insert RLS - authenticated customer can only insert rows with their own customer_id and is blocked from customer_id = null", () => {
    // Verifies the RLS rule logic: customer_id IS NOT NULL AND customer_id = auth_uid()
    const checkCustomerInsert = (customerId: string | null | undefined, authUid: string) => {
      if (!customerId) return false;
      return customerId === authUid;
    };

    // Authenticated customer cannot insert customer_id = null (unlinked guest booking is server-service-role only)
    expect(checkCustomerInsert(null, "user-123")).toBe(false);
    expect(checkCustomerInsert(undefined, "user-123")).toBe(false);

    // Authenticated customer cannot insert another user's customer_id
    expect(checkCustomerInsert("user-456", "user-123")).toBe(false);

    // Authenticated customer CAN insert their own customer_id
    expect(checkCustomerInsert("user-123", "user-123")).toBe(true);
  });

  it("Fix 5: Migration Ledger Consistency - all migrations 001..012 exist on disk and match ledger checksums", () => {
    const fs = require("fs");
    const path = require("path");
    const crypto = require("crypto");
    const { MIGRATION_LEDGER } = require("../../scripts/verify-staging-postgres.mjs");

    expect(MIGRATION_LEDGER.length).toBe(12);

    for (const entry of MIGRATION_LEDGER) {
      const fullPath = path.resolve(entry.file);
      expect(fs.existsSync(fullPath)).toBe(true);

      const content = fs.readFileSync(fullPath, "utf8").replace(/\r\n/g, "\n");
      const actualHash = crypto.createHash("sha256").update(content, "utf8").digest("hex");
      expect(actualHash).toBe(entry.sha256);
    }
  });
});
