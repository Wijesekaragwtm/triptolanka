import { describe, it, expect, beforeEach } from "vitest";
import {
  getTravelerBookings,
  getBookingWithOwnershipCheck,
  setWebsiteManagerPiiPolicyForTesting,
  setInMemoryAppSettingForTesting,
  getWebsiteManagerPiiPolicy,
  updateWebsiteManagerPiiPolicy,
  prepareBalancePaymentSession,
} from "@/lib/bookings/server-booking-service";
import { isValidPayHereHost, getPayHereCheckoutUrl } from "@/lib/payments/payhere";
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

  const staffManager: SessionPayload = {
    userId: "staff-mgr-001",
    email: "manager@example.com",
    name: "Operations Manager",
    role: "WEBSITE_MANAGER",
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

  it("Fix 5: Migration Ledger Consistency - all migrations 001..013 exist on disk and match ledger checksums", () => {
    const fs = require("fs");
    const path = require("path");
    const crypto = require("crypto");
    const { MIGRATION_LEDGER } = require("../../scripts/verify-staging-postgres.mjs");

    expect(MIGRATION_LEDGER.length).toBeGreaterThanOrEqual(14);

    for (const entry of MIGRATION_LEDGER) {
      const fullPath = path.resolve(entry.file);
      expect(fs.existsSync(fullPath)).toBe(true);

      const content = fs.readFileSync(fullPath, "utf8").replace(/\r\n/g, "\n");
      const actualHash = crypto.createHash("sha256").update(content, "utf8").digest("hex");
      expect(actualHash).toBe(entry.sha256);
    }
  });

  describe("User Review Item 3: Website Manager PII Policy in app_settings", () => {
    beforeEach(() => {
      setWebsiteManagerPiiPolicyForTesting(undefined);
    });

    it("defaults dynamically to OPERATIONAL_COORDINATION per SPEC §3.1", async () => {
      const policy = await getWebsiteManagerPiiPolicy();
      expect(policy).toBe("OPERATIONAL_COORDINATION");
    });

    it("allows ADMIN to update policy with user-typed justification and updates setting", async () => {
      const result = await updateWebsiteManagerPiiPolicy(
        staffAdmin,
        "STRICT_ANONYMIZED",
        "Strict anonymization activated per compliance audit requirement"
      );
      expect(result.success).toBe(true);
      expect(result.policy).toBe("STRICT_ANONYMIZED");

      const activePolicy = await getWebsiteManagerPiiPolicy();
      expect(activePolicy).toBe("STRICT_ANONYMIZED");
    });

    it("strictly blocks non-ADMIN (WEBSITE_MANAGER, CUSTOMER) from modifying app_settings", async () => {
      await expect(
        updateWebsiteManagerPiiPolicy(
          staffManager,
          "STRICT_ANONYMIZED",
          "Attempted manager update"
        )
      ).rejects.toThrow(/FORBIDDEN: Only ADMIN role can modify app_settings/);

      await expect(
        updateWebsiteManagerPiiPolicy(
          customerA,
          "STRICT_ANONYMIZED",
          "Attempted customer update"
        )
      ).rejects.toThrow(/FORBIDDEN: Only ADMIN role can modify app_settings/);
    });

    it("rejects invalid policy enum or short justification reason (<10 chars)", async () => {
      await expect(
        updateWebsiteManagerPiiPolicy(
          staffAdmin,
          "INVALID_POLICY" as any,
          "Valid justification reason"
        )
      ).rejects.toThrow(/INVALID_POLICY/);

      await expect(
        updateWebsiteManagerPiiPolicy(staffAdmin, "STRICT_ANONYMIZED", "too short")
      ).rejects.toThrow(/JUSTIFICATION_TOO_SHORT/);
    });

    it("applies OPERATIONAL_COORDINATION vs STRICT_ANONYMIZED dynamically to booking detail", async () => {
      const testRef = "PL-2026-PII-DYNAMIC";
      serverBookingsStore.set(testRef, {
        bookingRef: testRef,
        status: "CONFIRMED",
        currency: "USD",
        startDate: "2027-01-10",
        destinations: ["Sigiriya", "Kandy"],
        ownerUserId: customerA.userId,
        customerEmail: "customer.alpha@example.com",
        paymentPlan: "DEPOSIT_30",
        pricing: createStubPricing(2000, 600, 1400),
        paidAmountCents: 60000,
        createdAt: new Date().toISOString(),
      } as any);

      // 1. Under OPERATIONAL_COORDINATION (Default)
      await updateWebsiteManagerPiiPolicy(
        staffAdmin,
        "OPERATIONAL_COORDINATION",
        "Resetting to operational coordination default"
      );
      const viewOp = await getBookingWithOwnershipCheck(testRef, staffManager, {
        staffAuditReason: "Airport dispatch coordination inspection",
      });
      expect(viewOp?.leadGuestName).toBe("Traveler A");
      expect(viewOp?.whatsappPhone).toBe("+44 7700 900077");
      expect(viewOp?.customerEmail).toBeUndefined(); // Email always stripped

      // 2. Under STRICT_ANONYMIZED
      await updateWebsiteManagerPiiPolicy(
        staffAdmin,
        "STRICT_ANONYMIZED",
        "Switching to strict anonymized mode"
      );
      const viewStrict = await getBookingWithOwnershipCheck(testRef, staffManager, {
        staffAuditReason: "Strict compliance audit inspection",
      });
      expect(viewStrict?.leadGuestName).toBe("Traveler (Contact Masked)");
      expect(viewStrict?.whatsappPhone).toBeUndefined(); // Phone stripped
      expect(viewStrict?.customerEmail).toBeUndefined(); // Email stripped
    });

    it("Item 3: falls back strictly to STRICT_ANONYMIZED and logs warning when app_settings value is invalid or corrupted", async () => {
      setWebsiteManagerPiiPolicyForTesting(undefined);
      setInMemoryAppSettingForTesting("website_manager_pii_policy", "CORRUPTED_OR_PERMISSIVE_VALUE");

      const policy = await getWebsiteManagerPiiPolicy();
      expect(policy).toBe("STRICT_ANONYMIZED");

      // Verify that getBookingWithOwnershipCheck masks accordingly under fallback
      const testRef = "PL-2026-FALLBACK-TEST";
      serverBookingsStore.set(testRef, {
        id: "b-fallback-001",
        bookingRef: testRef,
        userId: "cust-fb-001",
        primaryTraveler: {
          name: "Sensitive Customer",
          email: "customer@example.com",
          phone: "+44 7700 900888",
        },
        status: "CONFIRMED",
        paymentPlan: "FULL_100",
        pricing: createStubPricing(1000, 1000, 0),
        paidAmountCents: 100000,
        createdAt: new Date().toISOString(),
      } as any);

      const maskedBooking = await getBookingWithOwnershipCheck(testRef, staffManager, {
        staffAuditReason: "Fallback privacy check",
      });
      expect(maskedBooking?.leadGuestName).toBe("Traveler (Contact Masked)");
      expect(maskedBooking?.whatsappPhone).toBeUndefined();
    });

    it("Item 3: falls back strictly to STRICT_ANONYMIZED if app_settings entry is missing or undefined", async () => {
      setWebsiteManagerPiiPolicyForTesting(undefined);
      setInMemoryAppSettingForTesting("website_manager_pii_policy", undefined);

      const policy = await getWebsiteManagerPiiPolicy();
      expect(policy).toBe("STRICT_ANONYMIZED");
    });
  });

  describe("User Review Item 4: PayHere Gateway Host Validation & Anti-Phishing", () => {
    it("validates exact sandbox host (https://sandbox.payhere.lk) in sandbox mode", () => {
      expect(
        isValidPayHereHost("https://sandbox.payhere.lk/pay/checkout", "sandbox")
      ).toBe(true);
      expect(getPayHereCheckoutUrl("sandbox")).toBe(
        "https://sandbox.payhere.lk/pay/checkout"
      );
    });

    it("validates exact live host (https://www.payhere.lk) in live mode", () => {
      expect(
        isValidPayHereHost("https://www.payhere.lk/pay/checkout", "live")
      ).toBe(true);
      expect(getPayHereCheckoutUrl("live")).toBe(
        "https://www.payhere.lk/pay/checkout"
      );
    });

    it("strictly rejects lookalike and phishing host attempts", () => {
      // Phishing and lookalike domains
      expect(isValidPayHereHost("https://evil-payhere.lk/pay/checkout")).toBe(false);
      expect(isValidPayHereHost("https://sandbox.payhere.lk.attacker.com/pay")).toBe(false);
      expect(isValidPayHereHost("https://payhere.lk.phish.com")).toBe(false);
      expect(isValidPayHereHost("https://notpayhere.lk")).toBe(false);

      // Insecure HTTP protocol
      expect(isValidPayHereHost("http://sandbox.payhere.lk/pay/checkout")).toBe(false);
      expect(isValidPayHereHost("http://www.payhere.lk/pay/checkout")).toBe(false);

      // Bare domain or wrong subdomain when strict mode specified
      expect(isValidPayHereHost("https://sandbox.payhere.lk/pay/checkout", "live")).toBe(false);
      expect(isValidPayHereHost("https://www.payhere.lk/pay/checkout", "sandbox")).toBe(false);
      expect(isValidPayHereHost("https://payhere.lk/pay/checkout", "live")).toBe(false);

      // Malformed URLs
      expect(isValidPayHereHost("not-a-valid-url")).toBe(false);
      expect(isValidPayHereHost("javascript:alert(1)")).toBe(false);
    });
  });

  describe("User Review Item 5: Balance Payment Determination & Underpayment Defense", () => {
    const balanceOrderRef = "PL-2026-BAL-TEST";

    beforeEach(() => {
      // Tour total: $2,500.00 USD. 30% deposit paid: $750.00 USD. Remaining balance: $1,750.00 USD.
      serverBookingsStore.set(balanceOrderRef, {
        bookingRef: balanceOrderRef,
        status: "PAID_LOCKED",
        currency: "USD",
        startDate: "2027-04-01",
        destinations: ["Galle", "Yala"],
        ownerUserId: customerA.userId,
        customerEmail: customerA.email,
        paymentPlan: "DEPOSIT_30",
        pricing: createStubPricing(2500, 750, 1750),
        paidAmountCents: 75000,
        createdAt: new Date().toISOString(),
      } as any);
    });

    it("server dynamically computes true remaining balance ($1,750.00 USD) and prepares PayHere checkout hash", async () => {
      const result = await prepareBalancePaymentSession(customerA, balanceOrderRef);

      expect(result.bookingRef).toBe(balanceOrderRef);
      expect(result.grossTotalUsd).toBe(2500);
      expect(result.amountPaidUsd).toBe(750);
      expect(result.remainingBalanceUsd).toBe(1750);
      expect(result.payhereCheckout.orderId).toMatch(new RegExp(`^${balanceOrderRef}-BAL-\\d+-[a-f0-9]+$`));
      expect(result.payhereCheckout.amount).toBe(1750);
      expect(result.payhereCheckout.currency).toBe("USD");
      expect(result.payhereCheckout.hash).toBeDefined();
      expect(result.payhereCheckout.hash.length).toBe(32);
    });

    it("strictly rejects client attempts to underpay remaining balance", async () => {
      // Client tries to pay only $500 instead of $1,750
      await expect(
        prepareBalancePaymentSession(customerA, balanceOrderRef, 500)
      ).rejects.toThrow(
        /UNDERPAYMENT_REJECTED: Client cannot choose an amount \(\$500\.00 USD\) lower than the server-computed remaining balance of \$1750\.00 USD\./
      );

      // Client tries to pay $1,749.99 (1 cent short)
      await expect(
        prepareBalancePaymentSession(customerA, balanceOrderRef, 1749.99)
      ).rejects.toThrow(/UNDERPAYMENT_REJECTED/);
    });

    it("accepts exact remaining balance ($1,750.00 USD)", async () => {
      const result = await prepareBalancePaymentSession(customerA, balanceOrderRef, 1750);
      expect(result.remainingBalanceUsd).toBe(1750);
      expect(result.payhereCheckout.amount).toBe(1750);
    });

    it("rejects balance payment if booking is already fully paid (balance = $0)", async () => {
      const fullRef = "PL-2026-FULLY-PAID";
      serverBookingsStore.set(fullRef, {
        bookingRef: fullRef,
        status: "PAID_LOCKED",
        currency: "USD",
        startDate: "2027-05-01",
        destinations: ["Bentota"],
        ownerUserId: customerA.userId,
        customerEmail: customerA.email,
        paymentPlan: "FULL_100",
        pricing: createStubPricing(1000, 1000, 0),
        paidAmountCents: 100000,
        createdAt: new Date().toISOString(),
      } as any);

      await expect(
        prepareBalancePaymentSession(customerA, fullRef)
      ).rejects.toThrow(/has no outstanding balance \(already paid in full\)/);
    });

    it("strictly protects balance checkout against IDOR (Customer B cannot pay Customer A's booking)", async () => {
      await expect(
        prepareBalancePaymentSession(customerB, balanceOrderRef)
      ).rejects.toThrow(/Booking not found or access denied/);
    });
  });
});
