import { describe, it, expect } from "vitest";
import {
  calculateTourPricing,
  calculateTouristPriceFromNet,
  calculatePlatformMargin,
  calculateInfluencerCommission,
  calculateInfluencerCommissionOnCancellation,
  autoAllocateRooms,
  DEFAULT_PLATFORM_MARKUP_PERCENT,
  DEFAULT_INFLUENCER_COMMISSION_PERCENT,
} from "@/lib/pricing";

describe("Phase 4: Pricing Engine v2, Markup, Pass-Through Taxes & Profit Guard", () => {
  const dummyMatrix = (origin: string, dest: string, type: string) => {
    if (origin === "BIA" && dest === "kandy" && type === "van") return 95;
    if (origin === "BIA" && dest === "kandy" && type === "car") return 75;
    if (origin === "kandy" && dest === "ella") return 80;
    if (origin === "ella" && dest === "galle" && type === "car") return 80;
    if (origin === "kandy" && dest === "BIA") return 90;
    return null;
  };

  const dummyLocalDay = (_place: string, _type: string) => 40;

  // G17: Platform Markup Math (OSC-3)
  it("G17: applies configurable platform markup (30% default) to partner net cost", () => {
    const partnerNetCost = 100;
    const touristPrice = calculateTouristPriceFromNet(partnerNetCost, DEFAULT_PLATFORM_MARKUP_PERCENT);
    const margin = calculatePlatformMargin(touristPrice, partnerNetCost);

    expect(touristPrice).toBe(130);
    expect(margin).toBe(30);

    // Custom 25% markup
    expect(calculateTouristPriceFromNet(200, 25)).toBe(250);
    expect(calculatePlatformMargin(250, 200)).toBe(50);
  });

  // G18: Mixed Per-Leg Transport & Scenic Train Leg (OSC-4)
  it("G18: calculates mixed per-leg transport modes including scenic train transfer", () => {
    const result = calculateTourPricing(
      { adults: 2, children: 0, infants: 0, residencyTier: "FOREIGN" },
      [
        {
          destinationId: "kandy",
          calculatedDays: 1,
          checkInDate: "2026-11-01",
          checkOutDate: "2026-11-02",
          vehicleType: "van",
          packages: [],
        },
        {
          destinationId: "ella",
          calculatedDays: 1,
          checkInDate: "2026-11-02",
          checkOutDate: "2026-11-03",
          vehicleType: "train",
          trainTicketRateUsd: 25,
          trainBaggageTransferRateUsd: 40,
          packages: [],
        },
      ],
      dummyMatrix,
      dummyLocalDay,
      [],
      {
        airportPickup: true,
        biaPlaceId: "BIA",
        useWholeTourVehicle: false,
        paymentPlan: "FULL_100",
      }
    );

    // Leg 1: BIA -> Kandy (van) = $95
    // Leg 2: Kandy -> Ella (train) = 25 * 2 + 40 = $90
    // Total transport = 95 + 90 = $185
    expect(result.transportTotal).toBe(185);
  });

  // G19: Own Transport ($0) Per Leg (OSC-4)
  it("G19: applies $0 transport charge and skips batta for customer own transport legs", () => {
    const result = calculateTourPricing(
      { adults: 2, children: 0, infants: 0, residencyTier: "FOREIGN" },
      [
        {
          destinationId: "kandy",
          calculatedDays: 1,
          checkInDate: "2026-11-01",
          checkOutDate: "2026-11-02",
          vehicleType: "van",
          doubleRoomRateUsd: 100,
          providesDriverQuarters: false,
          packages: [],
        },
        {
          destinationId: "ella",
          calculatedDays: 2,
          checkInDate: "2026-11-02",
          checkOutDate: "2026-11-04",
          vehicleType: "own", // Traveler using own transport
          doubleRoomRateUsd: 100,
          providesDriverQuarters: false,
          packages: [],
        },
      ],
      dummyMatrix,
      dummyLocalDay,
      [],
      {
        airportPickup: true,
        biaPlaceId: "BIA",
        useWholeTourVehicle: false,
        paymentPlan: "DEPOSIT_30",
      }
    );

    // Leg 1 (BIA -> Kandy van) = $95
    // Leg 2 (Kandy -> Ella own) = $0
    // Ella extra local day (own) = $0
    expect(result.transportTotal).toBe(95);

    // Driver batta applies ONLY to Stop 1 (1 night x $15), NOT Stop 2 (own transport)
    expect(result.driverBattaTotal).toBe(15);
  });

  // G20: Automatic Room Allocation Engine (OSC-5, WS2)
  it("G20: automatically allocates rooms and extra beds without manual bedding selection", () => {
    // 1 guest -> 1 room, 0 extra beds
    const alloc1 = autoAllocateRooms(1, 0);
    expect(alloc1.roomCount).toBe(1);
    expect(alloc1.extraBeds).toBe(0);

    // 2 guests -> 1 room, 0 extra beds
    const alloc2 = autoAllocateRooms(2, 0);
    expect(alloc2.roomCount).toBe(1);
    expect(alloc2.extraBeds).toBe(0);

    // 3 guests -> 1 room, 1 extra bed
    const alloc3 = autoAllocateRooms(2, 1);
    expect(alloc3.roomCount).toBe(1);
    expect(alloc3.extraBeds).toBe(1);

    // 4 guests -> 2 rooms, 0 extra beds
    const alloc4 = autoAllocateRooms(2, 2);
    expect(alloc4.roomCount).toBe(2);
    expect(alloc4.extraBeds).toBe(0);

    // 5 guests -> 2 rooms, 1 extra bed
    const alloc5 = autoAllocateRooms(3, 2);
    expect(alloc5.roomCount).toBe(2);
    expect(alloc5.extraBeds).toBe(1);

    // Infants do not consume bed allocation
    const allocWithInfant = autoAllocateRooms(2, 0, 1);
    expect(allocWithInfant.roomCount).toBe(1);
    expect(allocWithInfant.extraBeds).toBe(0);
  });

  // G21: Pass-Through Statutory Taxes & Profit Guard (FIND-15 / E3, E4)
  it("G21: exempts pass-through statutory park permits from group discount and prevents margin erosion", () => {
    const result = calculateTourPricing(
      { adults: 6, children: 0, infants: 0, residencyTier: "FOREIGN" },
      [
        {
          destinationId: "kandy",
          calculatedDays: 1,
          checkInDate: "2026-11-01",
          checkOutDate: "2026-11-02",
          doubleRoomRateUsd: 100, // $300 for 3 rooms
          roomQuantity: 3,
          packages: [
            {
              packageId: "yala-safari-permit",
              priceAddonAdultUsd: 50, // Operator guided experience addon ($300)
              foreignAdultFeeUsd: 40, // Government statutory park entry permit ($240)
              foreignChildFeeUsd: 20,
              saarcAdultFeeUsd: 25,
              saarcChildFeeUsd: 15,
              localNicFeeUsd: 5,
              jeepEntranceFeeUsd: 15, // Jeep permit ($15)
              safariJeepCount: 1,
            },
          ],
        },
      ],
      dummyMatrix,
      dummyLocalDay,
      [],
      {
        airportPickup: true,
        biaPlaceId: "BIA",
        paymentPlan: "DEPOSIT_30",
        groupDiscountPercent: 15,
        exemptStatutoryTaxesFromDiscount: true,
      }
    );

    // Statutory permits = 40 * 6 + 15 = $255 (statutory pass-through)
    expect(result.statutoryPermitsTotal).toBe(255);

    // Group discount should apply ONLY to discountable amount (Gross - Statutory Permits)
    // Discountable amount = Gross ($965) - Permits ($255) = $710
    // Group discount 15% of $710 = $106.50
    expect(result.groupDiscountAmount).toBe(106.5);
    expect(result.afterGroupDiscount).toBe(858.5);
  });

  // G22: Influencer Commission and Cancellation Adjustment (OSC-7, WS7)
  it("G22: calculates influencer affiliate commission on realized margin and adjusts upon cancellation", () => {
    const realizedMargin = 300;
    const originalCommission = calculateInfluencerCommission(realizedMargin, DEFAULT_INFLUENCER_COMMISSION_PERCENT);

    // 30% of $300 margin = $90
    expect(originalCommission).toBe(90);

    // Tour cancelled under 50% refund tier (operator retains 50%)
    const adjustedCommission = calculateInfluencerCommissionOnCancellation(originalCommission, 50);
    expect(adjustedCommission).toBe(45);

    // Tour cancelled with 100% full refund (operator retains 0%)
    expect(calculateInfluencerCommissionOnCancellation(originalCommission, 0)).toBe(0);
  });
});
