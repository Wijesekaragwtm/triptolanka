import { describe, it, expect } from "vitest";
import { encodeDraftPayload, decodeDraftPayload, DraftTourPayload } from "@/lib/route-engine/draft-codec";
import { checkTransitFatigue, recommendAdjacentDestinations, sortStopsAscending } from "@/lib/route-engine";

describe("Phase 2: Route Helpers, Recommendations & Draft Codec", () => {
  it("encodes and decodes stateless draft payloads accurately (FLOW-02)", () => {
    const draft: DraftTourPayload = {
      version: 1,
      adults: 2,
      children: 2,
      childAges: [7, 9],
      infants: 1,
      residencyTier: "FOREIGN",
      stops: [
        {
          destinationId: "sigiriya",
          packages: ["pkg-1"],
          roomQty: 1,
          mealPlan: "hb",
          vehicleQty: 1,
        },
      ],
    };

    const encoded = encodeDraftPayload(draft);
    expect(typeof encoded).toBe("string");
    expect(encoded.length).toBeGreaterThan(0);

    const decoded = decodeDraftPayload(encoded);
    expect(decoded).toEqual(draft);
  });

  it("safely rejects oversized or tampered draft payloads", () => {
    expect(decodeDraftPayload("")).toBeNull();
    expect(decodeDraftPayload("not-valid-base64-json")).toBeNull();
  });

  it("sorts stops in ascending order of route_order_index (ROUTE-01)", () => {
    const stops = [
      { destination: { id: "yala", name: "Yala", routeOrderIndex: 70, lat: 0, lng: 0 } },
      { destination: { id: "negombo", name: "Negombo", routeOrderIndex: 10, lat: 0, lng: 0 } },
      { destination: { id: "kandy", name: "Kandy", routeOrderIndex: 40, lat: 0, lng: 0 } },
    ];

    const sorted = sortStopsAscending(stops);
    expect(sorted.map((s) => s.destination.routeOrderIndex)).toEqual([10, 40, 70]);
  });

  it("recommends adjacent destinations based on route corridor proximity (ROUTE-02)", () => {
    const all = [
      { id: "bia", name: "BIA", routeOrderIndex: 10, lat: 0, lng: 0 },
      { id: "sigiriya", name: "Sigiriya", routeOrderIndex: 20, lat: 0, lng: 0 },
      { id: "kandy", name: "Kandy", routeOrderIndex: 40, lat: 0, lng: 0 },
      { id: "nuwara", name: "Nuwara Eliya", routeOrderIndex: 50, lat: 0, lng: 0 },
      { id: "galle", name: "Galle", routeOrderIndex: 90, lat: 0, lng: 0 },
    ];

    const active = [{ id: "sigiriya", name: "Sigiriya", routeOrderIndex: 20, lat: 0, lng: 0 }];
    const recs = recommendAdjacentDestinations(active, all, 2);

    // Closest to index 20 are BIA (index 10, diff 10) and Kandy (index 40, diff 20)
    expect(recs.map((r) => r.id)).toEqual(["bia", "kandy"]);
  });

  it("detects high transit fatigue and suggests intermediate stopovers (ROUTE-08)", () => {
    const origin = { id: "colombo", name: "Colombo", routeOrderIndex: 10, lat: 0, lng: 0 };
    const dest = { id: "ella", name: "Ella", routeOrderIndex: 50, lat: 0, lng: 0 };
    const all = [
      origin,
      { id: "kandy", name: "Kandy", routeOrderIndex: 40, lat: 0, lng: 0 },
      dest,
    ];

    const fatigue = checkTransitFatigue(210, 5.5, origin, dest, all);
    expect(fatigue.isFatigued).toBe(true);
    expect(fatigue.suggestedStopover?.name).toBe("Kandy");
  });
});

