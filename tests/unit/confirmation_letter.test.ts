import { describe, it, expect, vi } from "vitest";
import * as emailModule from "@/lib/notifications/email";
import {
  generateConfirmationLetterData,
  assertNoForbiddenPII,
  ConfirmationLetterInput,
} from "@/lib/voucher/confirmation-letter";

describe("WS6: Branded A4 Tour Confirmation Letter (Blueprint & V2 Change Prompt)", () => {
  const baseInput: ConfirmationLetterInput = {
    bookingRef: "TL-2026-8812",
    leadGuest: {
      firstName: "Marcus",
      lastName: "Vance",
      country: "United Kingdom",
    },
    party: {
      adults: 2,
      children: 1,
      infants: 0,
    },
    startDate: "2026-11-15",
    endDate: "2026-11-22",
    allPartnersConfirmed: true,
    roomAllocation: {
      totalRooms: 2,
      rooms: [
        { roomType: "Deluxe Forest Pavilion", count: 1, bedConfig: "1 King Bed" },
        { roomType: "Superior Twin Room", count: 1, bedConfig: "2 Twin Beds" },
      ],
    },
    itinerary: [
      {
        dayNumber: 1,
        title: "Arrival at BIA & Scenic Transfer to Sigiriya",
        location: "Sigiriya",
        description: "Chauffeur meet-and-greet at BIA Arrivals hall. Scenic private van transfer.",
        hotelName: "Heritance Kandalama",
        roomType: "Deluxe Forest Pavilion",
        mealPlan: "Half Board (HB)",
        transportMode: "vehicle",
        vehicleCategory: "Luxury Van (Toyota HiAce)",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["Sigiriya Rock Fortress Entry"],
      },
      {
        dayNumber: 2,
        title: "Sigiriya Lion Rock Sunrise & Minneriya Safari",
        location: "Sigiriya / Minneriya",
        description: "Early ascent of Sigiriya citadel followed by private Minneriya safari.",
        hotelName: "Heritance Kandalama",
        roomType: "Deluxe Forest Pavilion",
        mealPlan: "Half Board (HB)",
        transportMode: "vehicle",
        vehicleCategory: "4x4 Open Safari Jeep",
        chauffeurName: "Priyantha Silva",
        chauffeurPhone: "+94 77 009 0077",
        statutoryPermits: ["DWC Wildlife Park Permit (Minneriya)"],
      },
    ],
    financials: {
      grossTotalUsd: 1450,
      statutoryPermitsPassThroughUsd: 110,
      totalPaidUsd: 1450,
      balanceDueUsd: 0,
      paymentMethod: "PayHere Card Gateway (Verified)",
      transactionId: "TXN-TL-2026-8812-01",
    },
    version: 1,
  };

  it("extracts all required fields and SLTDA accreditation details", () => {
    const letter = generateConfirmationLetterData(baseInput);

    expect(letter.bookingRef).toBe("TL-2026-8812");
    expect(letter.dmc.name).toBe("TripToLanka Luxury Travel DMC (Pvt) Ltd");
    expect(letter.dmc.license).toBe("SLTDA/SQA/PRO/01294");
    expect(letter.leadTraveler.fullName).toBe("Marcus Vance");
    expect(letter.leadTraveler.country).toBe("United Kingdom");
    expect(letter.partyComposition.headcountText).toBe("2 Adults, 1 Child");
    expect(letter.dates.start).toBe("2026-11-15");
    expect(letter.dates.end).toBe("2026-11-22");
    expect(letter.dates.durationDays).toBe(8);
    expect(letter.roomAllocation.totalRooms).toBe(2);
    expect(letter.itinerary.length).toBe(2);
    expect(letter.financials.grossTotalUsd).toBe(1450);
    expect(letter.financials.statutoryPermitsPassThroughUsd).toBe(110);
    expect(letter.qrVoucher.signatureHash).toBeDefined();
    expect(letter.qrVoucher.verificationUrl).toContain("TL-2026-8812");
  });

  it("enforces honest status wording when awaiting supplier confirmation", () => {
    const unconfirmedInput = { ...baseInput, allPartnersConfirmed: false };
    const letter = generateConfirmationLetterData(unconfirmedInput);

    expect(letter.status.code).toBe("AWAITING_SUPPLIER_CONFIRMATION");
    expect(letter.status.displayTitle).toBe("Booking received, awaiting supplier confirmation");
    expect(letter.status.isFullyLocked).toBe(false);
  });

  it("enforces honest status wording when all partners have confirmed", () => {
    const confirmedInput = { ...baseInput, allPartnersConfirmed: true };
    const letter = generateConfirmationLetterData(confirmedInput);

    expect(letter.status.code).toBe("CONFIRMED");
    expect(letter.status.displayTitle).toBe("Confirmed");
    expect(letter.status.isFullyLocked).toBe(true);
  });

  it("includes dynamic cancellation policy summary from policy tiers", () => {
    const customTiers = [
      { minDaysBefore: 30, refundPercent: 100, label: "30+ days" },
      { minDaysBefore: 14, refundPercent: 50, label: "14-29 days" },
      { minDaysBefore: 0, refundPercent: 0, label: "0-13 days" },
    ];
    const letter = generateConfirmationLetterData({ ...baseInput, cancellationTiers: customTiers });

    expect(letter.cancellationPolicySummary).toContain("30 days or more before tour start: 100% refund.");
    expect(letter.cancellationPolicySummary).toContain("14 days or more before tour start: 50% refund.");
    expect(letter.cancellationPolicySummary).toContain("0% refund");
  });

  it("strictly forbids passport and NIC numbers from appearing in confirmation letter payload", () => {
    const letter = generateConfirmationLetterData(baseInput);

    // Assert using the security validation function
    expect(() => assertNoForbiddenPII(letter as unknown as Record<string, unknown>)).not.toThrow();

    // Verify forbidden key injection triggers rejection
    const maliciousPayload = {
      ...letter,
      passportNumber: "N12345678",
    };
    expect(() => assertNoForbiddenPII(maliciousPayload as unknown as Record<string, unknown>)).toThrow(
      /Forbidden PII key detected/
    );
  });

  it("increments version number and sets generation timestamp", () => {
    const letterV1 = generateConfirmationLetterData({ ...baseInput, version: 1 });
    const letterV2 = generateConfirmationLetterData({ ...baseInput, version: 2 });

    expect(letterV1.metadata.version).toBe("v1.0");
    expect(letterV2.metadata.version).toBe("v2.0");
    expect(new Date(letterV1.metadata.generatedAt).getTime()).toBeGreaterThan(0);
  });

  it("Item 4: fails closed in production with alert task if policy is placeholder or missing tiers", async () => {
    process.env.APP_ENV = "production";
    const alertSpy = vi.spyOn(emailModule, "sendAdminMismatchAlertEmail").mockResolvedValue({
      id: "alert-123",
      status: "SENT",
    });

    // 1. Missing tiers in production -> throws CANCELLATION_POLICY_UNAVAILABLE
    expect(() =>
      generateConfirmationLetterData({
        ...baseInput,
        cancellationTiers: [],
      })
    ).toThrow(/CANCELLATION_POLICY_UNAVAILABLE/);
    expect(alertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: baseInput.bookingRef,
        reason: "CANCELLATION_POLICY_UNAVAILABLE",
      })
    );

    // 2. Placeholder policy in production -> throws CANCELLATION_POLICY_UNAVAILABLE
    expect(() =>
      generateConfirmationLetterData({
        ...baseInput,
        isPolicyPlaceholder: true,
        cancellationTiers: [
          { minDaysBefore: 30, refundPercent: 100, label: "30+ days: 100%" }
        ],
      })
    ).toThrow(/CANCELLATION_POLICY_UNAVAILABLE/);

    alertSpy.mockRestore();
    process.env.APP_ENV = "test";
  });

});
