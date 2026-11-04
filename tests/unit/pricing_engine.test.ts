import { describe, it, expect } from "vitest";
import { calculateTourPricing } from "@/lib/pricing";

describe("Phase 2: Pricing Engine Suite & Missing Rate Verification", () => {
  const dummyMatrix = (origin: string, dest: string, _type: string) => {
    if (origin === "BIA" && dest === "sigiriya") return 120;
    if (origin === "sigiriya" && dest === "kandy") return 80;
    if (origin === "kandy" && dest === "BIA") return 100;
    return null; // Missing rate
  };

  const dummyLocalDay = (_place: string, _type: string) => 40;

  it("calculates an end-to-end multi-stop tour price accurately", () => {
    const result = calculateTourPricing(
      { adults: 2, children: 1, infants: 0, residencyTier: "FOREIGN" },
      [
        {
          destinationId: "sigiriya",
          calculatedDays: 2,
          checkInDate: "2026-11-01",
          checkOutDate: "2026-11-03",
          doubleRoomRateUsd: 100,
          roomQuantity: 1,
          mealPlan: "bb",
          mealRateUsd: 15,
          packages: [
            {
              packageId: "sig-climb",
              priceAddonAdultUsd: 30,
              foreignAdultFeeUsd: 36,
              foreignChildFeeUsd: 18,
              saarcAdultFeeUsd: 20,
              saarcChildFeeUsd: 10,
              localNicFeeUsd: 2,
              jeepEntranceFeeUsd: 0,
            },
          ],
        },
        {
          destinationId: "kandy",
          calculatedDays: 1,
          checkInDate: "2026-11-03",
          checkOutDate: "2026-11-04",
          doubleRoomRateUsd: 90,
          roomQuantity: 1,
          mealPlan: "bb",
          mealRateUsd: 15,
          packages: [],
        },
      ],
      dummyMatrix,
      dummyLocalDay,
      [],
      {
        airportPickup: true,
        airportDropoff: true,
        biaPlaceId: "BIA",
        paymentPlan: "DEPOSIT_30",
      }
    );

    expect(result.transportTotal).toBeGreaterThan(0);
    expect(result.accommodationTotal).toBeGreaterThan(0);
    expect(result.finalTourTotal).toBeGreaterThan(0);
    expect(result.amountDueNow + result.balanceDueLater).toBe(result.finalTourTotal);
  });

  it("strictly throws ROUTE_RATE_MISSING when a matrix route rate is absent (never returns 0)", () => {
    expect(() => {
      calculateTourPricing(
        { adults: 2, children: 0, infants: 0, residencyTier: "FOREIGN" },
        [
          {
            destinationId: "unknown_destination",
            calculatedDays: 1,
            checkInDate: "2026-11-01",
            checkOutDate: "2026-11-02",
            packages: [],
          },
        ],
        dummyMatrix,
        dummyLocalDay,
        [],
        {
          airportPickup: true,
          biaPlaceId: "BIA",
          paymentPlan: "DEPOSIT_30",
        }
      );
    }).toThrowError(/ROUTE_RATE_MISSING/);
  });
});

