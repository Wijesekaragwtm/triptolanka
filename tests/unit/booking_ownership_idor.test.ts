import { describe, it, expect, beforeEach } from "vitest";
import {
  getTravelerBookings,
  getBookingWithOwnershipCheck,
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

  it("Staff Access: Staff role (ADMIN) can inspect bookings across travelers", async () => {
    const adminAlpha = await getBookingWithOwnershipCheck("PL-2026-ALPHA1", staffAdmin);
    expect(adminAlpha).not.toBeNull();
    expect(adminAlpha?.bookingRef).toBe("PL-2026-ALPHA1");

    const adminBeta = await getBookingWithOwnershipCheck("PL-2026-BETA02", staffAdmin);
    expect(adminBeta).not.toBeNull();
    expect(adminBeta?.bookingRef).toBe("PL-2026-BETA02");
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
    expect(correlated?.statusPlain).toBe("Confirmed");
    expect(correlated?.amountPaidUsd).toBe(2100);
  });
});
