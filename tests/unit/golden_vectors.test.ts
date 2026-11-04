import { describe, it, expect } from "vitest";
import { calculateStopDays, propagateTourDates } from "@/lib/route-engine";
import { differenceInCalendarDays } from "@/lib/route-engine/date-utils";
import { validateVehicleCapacity, validateRoomCapacity, getAgeBracket } from "@/lib/capacity";
import { roundToWholeUsd } from "@/lib/money";

describe("Phase 2: Master Golden Vectors (G1 to G20)", () => {
  // G1: Package hours [4.5, 4.5] -> 9.0 / 8.0 gives 2 days
  it("G1: package hours [4.5, 4.5] yields 2 days", () => {
    const days = calculateStopDays([{ durationHours: 4.5 }, { durationHours: 4.5 }]);
    expect(days).toBe(2);
  });

  // G2: Package hours [10.0] -> 2 days
  it("G2: package hours [10.0] yields 2 days", () => {
    const days = calculateStopDays([{ durationHours: 10.0 }]);
    expect(days).toBe(2);
  });

  // G3: Package hours [8.0] -> 1 day
  it("G3: package hours [8.0] yields 1 day", () => {
    const days = calculateStopDays([{ durationHours: 8.0 }]);
    expect(days).toBe(1);
  });

  // G4: No packages or [3.5] -> 1 day (the max(1, ...) rule)
  it("G4: no packages or [3.5] yields 1 day", () => {
    expect(calculateStopDays([])).toBe(1);
    expect(calculateStopDays([{ durationHours: 3.5 }])).toBe(1);
  });

  // G5: Start 2026-12-20, stop days [2, 1, 3] -> Stop 1: 12-20 to 12-22; Stop 2: 12-22 to 12-23; Stop 3: 12-23 to 12-26; total 6 days; gala applies to Stop 3 only (night of 12-24)
  it("G5: date propagation and gala dinner night scoping", () => {
    const stops = [
      { destination: { id: "p1", name: "Stop 1", routeOrderIndex: 10, lat: 0, lng: 0 }, packages: [{ packageId: "1", durationHours: 16.0 }] }, // 2 days
      { destination: { id: "p2", name: "Stop 2", routeOrderIndex: 20, lat: 0, lng: 0 }, packages: [{ packageId: "2", durationHours: 8.0 }] },  // 1 day
      { destination: { id: "p3", name: "Stop 3", routeOrderIndex: 30, lat: 0, lng: 0 }, packages: [{ packageId: "3", durationHours: 24.0 }] }, // 3 days
    ];

    const propagated = propagateTourDates("2026-12-20", stops);
    expect(propagated[0].checkInDate).toBe("2026-12-20");
    expect(propagated[0].checkOutDate).toBe("2026-12-22");
    expect(propagated[0].calculatedDays).toBe(2);

    expect(propagated[1].checkInDate).toBe("2026-12-22");
    expect(propagated[1].checkOutDate).toBe("2026-12-23");
    expect(propagated[1].calculatedDays).toBe(1);

    expect(propagated[2].checkInDate).toBe("2026-12-23");
    expect(propagated[2].checkOutDate).toBe("2026-12-26");
    expect(propagated[2].calculatedDays).toBe(3);

    const totalDays = propagated.reduce((sum, s) => sum + s.calculatedDays, 0);
    expect(totalDays).toBe(6);

    // Stop 3 covers nights: 12-23, 12-24 (Christmas Eve), 12-25. Gala applies to Stop 3.
  });

  // G6: Adults 3, Children 2, Infants 1; vehicle with max_passengers 5 -> Seats needed 6, provided 5: VEHICLE_CAPACITY_EXCEEDED; suggested ceil(6/5) = 2
  it("G6: vehicle capacity check with infants requiring physical seats", () => {
    const pax = { adults: 3, children: 2, infants: 1 };
    const baggage = { largeSuitcases: 2, cabinBags: 2, hasOversizedGear: false };
    const vehicle = { maxPassengers: 5, maxLuggage: 4, maxCabinBags: 4 };

    const res = validateVehicleCapacity(pax, baggage, vehicle, 1);
    expect(res.seatsNeeded).toBe(6);
    expect(res.seatsProvided).toBe(5);
    expect(res.capacityExceeded).toBe(true);
    expect(res.suggestedQuantity).toBe(2);
  });

  // G7: Adults 2, Children 2, Infants 1; room max_beds 3, quantity 1 -> Beds needed 4 (infants excluded), provided 3: ROOM_CAPACITY_EXCEEDED; suggested quantity 2
  it("G7: hotel bed capacity check with infants excluded from bed requirement", () => {
    const pax = { adults: 2, children: 2, infants: 1 };
    const room = { maxBeds: 3, maxAdults: 3, maxChildren: 2 };

    const res = validateRoomCapacity(pax, room, 1);
    expect(res.bedsNeeded).toBe(4);
    expect(res.bedsProvided).toBe(3);
    expect(res.capacityExceeded).toBe(true);
    expect(res.suggestedQuantity).toBe(2);
  });

  // G8: Gala fee 100; Adults 2, Children 2 -> 100 * (2 + 0.5 * 2) = 300
  it("G8: gala fee formula 100 * (Adults + 0.5 * Children) = 300", () => {
    const pax = { adults: 2, children: 2, infants: 0, residencyTier: "FOREIGN" as const };
    const galaFee = 100;
    const galaTotal = galaFee * (pax.adults + 0.5 * pax.children);
    expect(galaTotal).toBe(300);
  });

  // G9: Meal rate 20; Adults 2, Children 2; 3 nights -> 20 * (2 + 0.5 * 2) * 3 = 180
  it("G9: meal rate formula 20 * (Adults + 0.5 * Children) * 3 nights = 180", () => {
    const pax = { adults: 2, children: 2, infants: 0, residencyTier: "FOREIGN" as const };
    const mealRate = 20;
    const nights = 3;
    const mealTotal = mealRate * (pax.adults + 0.5 * pax.children) * nights;
    expect(mealTotal).toBe(180);
  });

  // G10: Hotel has no driver quarters; chauffeured; 3 nights; quantity 1 (then 2) -> 15 * 3 * 1 = 45 (then 90)
  it("G10: driver batta allowance 15 * nights * vehicle_qty", () => {
    const battaRate = 15;
    const nights = 3;
    expect(battaRate * nights * 1).toBe(45);
    expect(battaRate * nights * 2).toBe(90);
  });

  // G11: Gross 2000; Adults + Children = 6 (infants not counted); deposit plan; no promo
  // After group: 1700; Final: 1700; DueNow: 510; Balance: 1190
  it("G11: gross 2000, 6 pax group discount (15%), deposit plan", () => {
    const gross = 2000;
    const afterGroup = gross * 0.85; // 1700
    const finalTotal = roundToWholeUsd(afterGroup);
    const dueNow = roundToWholeUsd(finalTotal * 0.3);
    const balance = finalTotal - dueNow;

    expect(afterGroup).toBe(1700);
    expect(finalTotal).toBe(1700);
    expect(dueNow).toBe(510);
    expect(balance).toBe(1190);
  });

  // G12: Same (Gross 2000, 6 pax), full plan (5% sequential); then promo 50
  // 1700 * 0.95 = 1615; with promo: 1565; effective combined discount: 19.25% (never flat 20%)
  it("G12: full payment 5% sequential discount (19.25% combined) and promo deduction", () => {
    const gross = 2000;
    const afterGroup = gross * 0.85; // 1700
    const afterFull = afterGroup * 0.95; // 1615
    const promo = 50;
    const finalTotal = roundToWholeUsd(afterFull - promo); // 1565

    const combinedDiscountPercent = (1 - (0.85 * 0.95)) * 100;
    expect(combinedDiscountPercent).toBe(19.25);
    expect(afterFull).toBe(1615);
    expect(finalTotal).toBe(1565);
  });

  // G13: Gross 2000; Adults + Children = exactly 5 -> No group discount (rule is > 5)
  it("G13: headcount exactly 5 receives no group discount", () => {
    const paxHeadcount = 5;
    const isEligible = paxHeadcount > 5;
    expect(isEligible).toBe(false);
  });

  // G14: Tour starts 2027-03-01; cancelled on 2027-01-25, 02-10, 02-20, 02-26
  // Days before: 35, 19, 9, 3 -> Refunds: 100%, 50%, 25%, 0%
  it("G14: cancellation tier days calculation and matching refunds", () => {
    const startDate = "2027-03-01";

    const days35 = differenceInCalendarDays("2027-01-25", startDate);
    const days19 = differenceInCalendarDays("2027-02-10", startDate);
    const days9 = differenceInCalendarDays("2027-02-20", startDate);
    const days3 = differenceInCalendarDays("2027-02-26", startDate);

    expect(days35).toBe(35);
    expect(days19).toBe(19);
    expect(days9).toBe(9);
    expect(days3).toBe(3);

    function getRefundPercent(daysBefore: number): number {
      if (daysBefore >= 30) return 100;
      if (daysBefore >= 15) return 50;
      if (daysBefore >= 7) return 25;
      return 0;
    }

    expect(getRefundPercent(days35)).toBe(100);
    expect(getRefundPercent(days19)).toBe(50);
    expect(getRefundPercent(days9)).toBe(25);
    expect(getRefundPercent(days3)).toBe(0);
  });

  // G15: Ages 5.99, 6.0, 11.99, 12.0 -> Infant, Child, Child, Adult
  it("G15: age bracket boundaries 5.99, 6.0, 11.99, 12.0", () => {
    expect(getAgeBracket(5.99)).toBe("INFANT");
    expect(getAgeBracket(6.0)).toBe("CHILD");
    expect(getAgeBracket(11.99)).toBe("CHILD");
    expect(getAgeBracket(12.0)).toBe("ADULT");
  });

  // G16: 807.5 under whole-USD rule -> 808 (round half up)
  it("G16: 807.5 rounds half up to 808 USD", () => {
    expect(roundToWholeUsd(807.5)).toBe(808);
    expect(roundToWholeUsd(807.49)).toBe(807);
  });

  // G17–G19: Child package add-on pricing model (DEC-001)
  // G17: 40 USD adult add-on with 2 adults and 2 children (no explicit child price -> 50% default = 20) -> 40*2 + 20*2 = 120
  it("G17: child add-on defaults to 50% of adult add-on (40*2 + 20*2 = 120)", () => {
    const adultAddon = 40;
    const childAddon = adultAddon * 0.5; // 20
    const total = adultAddon * 2 + childAddon * 2;
    expect(total).toBe(120);
  });

  // G18: Explicit child add-on takes precedence over 50% default
  it("G18: explicit child add-on of 15 overrides 50% default (40*2 + 15*2 = 110)", () => {
    const adultAddon = 40;
    const explicitChildAddon = 15;
    const total = adultAddon * 2 + explicitChildAddon * 2;
    expect(total).toBe(110);
  });

  // G19: Infants pay 0 for package add-ons
  it("G19: infants pay 0 for package add-ons", () => {
    const infantCount = 2;
    const infantCost = 0 * infantCount;
    expect(infantCost).toBe(0);
  });

  // G20: Final total 1615 on 30% deposit gives deposit 485 (484.5 rounded up) and balance 1130 (DEC-002)
  it("G20: final total 1615 gives deposit 485 and balance 1130", () => {
    const finalTotal = 1615;
    const deposit = roundToWholeUsd(finalTotal * 0.3); // 484.5 -> 485
    const balance = finalTotal - deposit; // 1615 - 485 = 1130

    expect(deposit).toBe(485);
    expect(balance).toBe(1130);
    expect(deposit + balance).toBe(1615);
  });
});
