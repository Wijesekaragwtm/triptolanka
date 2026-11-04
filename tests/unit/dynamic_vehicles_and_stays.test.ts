import { describe, it, expect } from "vitest";
import {
  getDynamicVehicles,
  getDynamicVehiclesByOwner,
  upsertDynamicVehicle,
  getDynamicVehicleById,
} from "@/lib/vehicles/store";
import { DynamicVehicle } from "@/lib/vehicles/types";
import { getHotelsForDestination } from "@/lib/hotels/store";
import { validateVehicleCapacity } from "@/lib/capacity";

describe("Dynamic Vehicle & Tourist Seat Configuration (DEC-007)", () => {
  it("retrieves default fleet with zero hardcoded seat capacities", () => {
    const fleet = getDynamicVehicles();
    expect(fleet.length).toBeGreaterThanOrEqual(5);

    const hiace = fleet.find((v) => v.id === "veh-hiace-01");
    expect(hiace).toBeDefined();
    expect(hiace?.max_passengers).toBe(7); // Configurable seats
    expect(hiace?.vehicle_type).toBe("van");

    const coaster = fleet.find((v) => v.id === "veh-coaster-03");
    expect(coaster).toBeDefined();
    expect(coaster?.max_passengers).toBe(14); // Configurable minibus seats
    expect(coaster?.vehicle_type).toBe("minibus");
  });

  it("allows vehicle owner to update available tourist seats and vehicle details", () => {
    const customVehicle: DynamicVehicle = {
      id: "veh-test-custom-01",
      name: "Custom KDH High-Roof Van",
      vehicle_type: "van",
      category_label: "Luxury Passenger Van",
      max_passengers: 9, // Owner selects 9 seats for tourists
      max_luggage: 6,
      max_cabin_bags: 6,
      plate_number: "WP ND-8899",
      driver_name: "Nimal Fernando",
      driver_phone: "+94 77 111 2233",
      sltda_license_no: "SLTDA/CG/2026/9988",
      insurance_expiry_date: "2027-10-15",
      is_active: true,
      owner_user_id: "owner-v1",
      owner_name: "Lanka Chauffeur & Fleet Co.",
      features: ["A/C", "Cool Box"],
      daily_rate_usd: 110,
    };

    upsertDynamicVehicle(customVehicle);

    const fetched = getDynamicVehicleById("veh-test-custom-01");
    expect(fetched).toBeDefined();
    expect(fetched?.max_passengers).toBe(9);
    expect(fetched?.driver_name).toBe("Nimal Fernando");

    // Capacity validator reads dynamically from the configured seats
    const check = validateVehicleCapacity(
      { adults: 8, children: 1, infants: 0 },
      { largeSuitcases: 4, cabinBags: 4, hasOversizedGear: false },
      {
        maxPassengers: fetched!.max_passengers,
        maxLuggage: fetched!.max_luggage,
        maxCabinBags: fetched!.max_cabin_bags,
      },
      1
    );
    expect(check.capacityExceeded).toBe(false);
  });

  it("filters vehicles by owner ID for multi-tenant chauffeur partners", () => {
    const ownerVehicles = getDynamicVehiclesByOwner("owner-v1");
    expect(ownerVehicles.length).toBeGreaterThanOrEqual(1);
    ownerVehicles.forEach((v) => {
      expect(v.owner_user_id).toBe("owner-v1");
    });
  });

  it("dynamically validates capacity when tourist party exceeds seats", () => {
    const sedan = getDynamicVehicles().find((v) => v.vehicle_type === "car");
    expect(sedan).toBeDefined();

    // 4 adults in a sedan with max_passengers = 3
    const check = validateVehicleCapacity(
      { adults: 4, children: 0, infants: 0 },
      { largeSuitcases: 2, cabinBags: 2, hasOversizedGear: false },
      {
        maxPassengers: sedan!.max_passengers,
        maxLuggage: sedan!.max_luggage,
        maxCabinBags: sedan!.max_cabin_bags,
      },
      1
    );
    expect(check.capacityExceeded).toBe(true);
    expect(check.blockerReason).toContain("seats needed");

    // Adding 2nd sedan resolves capacity
    const checkWith2 = validateVehicleCapacity(
      { adults: 4, children: 0, infants: 0 },
      { largeSuitcases: 2, cabinBags: 2, hasOversizedGear: false },
      {
        maxPassengers: sedan!.max_passengers,
        maxLuggage: sedan!.max_luggage,
        maxCabinBags: sedan!.max_cabin_bags,
      },
      2
    );
    expect(checkWith2.capacityExceeded).toBe(false);
  });
});

describe("Destination Boutique Hotels Catalog (Core Promise)", () => {
  it("provides vetted boutique luxury hotels for each destination hub", () => {
    const destinations = ["dest-1", "dest-2", "dest-3", "dest-4", "dest-5", "dest-6"];
    destinations.forEach((destId) => {
      const hotels = getHotelsForDestination(destId);
      expect(hotels.length).toBeGreaterThanOrEqual(1);
      expect(hotels[0].destinationId).toBe(destId);
      expect(hotels[0].baseRateUsd).toBeGreaterThan(0);
      expect(hotels[0].roomTypes.length).toBeGreaterThanOrEqual(1);
      expect(hotels[0].mealPlans.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("finds Heritance Kandalama for Sigiriya (dest-2)", () => {
    const hotels = getHotelsForDestination("dest-2");
    const kandalama = hotels.find((h) => h.id === "h-sigiriya-01");
    expect(kandalama).toBeDefined();
    expect(kandalama?.name).toBe("Heritance Kandalama");
    expect(kandalama?.tier).toBe("BOUTIQUE_HERITAGE");
    expect(kandalama?.starRating).toBe(5);
  });
});
