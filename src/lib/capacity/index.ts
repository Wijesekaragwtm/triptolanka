/**
 * Passenger Age Bracket & Capacity Validation Engine
 * Spec §5, CAP-01 to CAP-07
 */

export type AgeBracket = "ADULT" | "CHILD" | "INFANT";

export interface PassengerHeadcount {
  adults: number;
  children: number;
  childAges?: number[];
  infants: number;
}

export interface BaggageHeadcount {
  largeSuitcases: number;
  cabinBags: number;
  hasOversizedGear: boolean; // surfboards, golf bags, camera tripods
}

export interface VehicleCapacity {
  maxPassengers: number;
  maxLuggage: number;
  maxCabinBags: number;
}

export interface RoomCapacity {
  maxBeds: number;
  maxAdults: number;
  maxChildren: number;
}

/**
 * CAP-01: Maps exact passenger age to age bracket.
 * Adults: 12+
 * Children: 6 to 11.99
 * Infants: under 6 (< 6.00)
 */
export function getAgeBracket(age: number): AgeBracket {
  if (age < 6) return "INFANT";
  if (age < 12) return "CHILD";
  return "ADULT";
}

/**
 * CAP-02 & CAP-03: Vehicle Capacity Validation
 */
export function validateVehicleCapacity(
  pax: PassengerHeadcount,
  baggage: BaggageHeadcount,
  vehicle: VehicleCapacity,
  quantity: number
) {
  // Seats needed: Adults + Children + Infants (infants legally require vehicle seat)
  const seatsNeeded = pax.adults + pax.children + pax.infants;
  const seatsProvided = vehicle.maxPassengers * quantity;

  // Luggage: large suitcases + (oversized ? 2 : 0)
  const largeBagsNeeded = baggage.largeSuitcases + (baggage.hasOversizedGear ? 2 : 0);
  const bagsProvided = vehicle.maxLuggage * quantity;

  const seatsExceeded = seatsNeeded > seatsProvided;
  const bagsExceeded = largeBagsNeeded > bagsProvided;
  const capacityExceeded = seatsExceeded || bagsExceeded;

  const suggestedQuantity = Math.max(
    Math.ceil(seatsNeeded / vehicle.maxPassengers),
    Math.ceil(largeBagsNeeded / (vehicle.maxLuggage || 1)),
    1
  );

  return {
    seatsNeeded,
    seatsProvided,
    largeBagsNeeded,
    bagsProvided,
    capacityExceeded,
    seatsExceeded,
    bagsExceeded,
    suggestedQuantity,
    blockerReason: capacityExceeded
      ? `${seatsNeeded} seats needed, ${seatsProvided} provided. Add vehicles or pick a higher-capacity vehicle.`
      : null,
  };
}

/**
 * CAP-05 & CAP-06: Room Bed Capacity Validation per Stop
 */
export function validateRoomCapacity(
  pax: PassengerHeadcount,
  room: RoomCapacity,
  roomQuantity: number
) {
  // Beds needed: Adults + Children (infants share parents' crib/bed free of charge)
  const bedsNeeded = pax.adults + pax.children;
  const bedsProvided = room.maxBeds * roomQuantity;

  const capacityExceeded = bedsNeeded > bedsProvided;
  const suggestedQuantity = Math.max(Math.ceil(bedsNeeded / room.maxBeds), 1);

  return {
    bedsNeeded,
    bedsProvided,
    capacityExceeded,
    suggestedQuantity,
    blockerReason: capacityExceeded
      ? `${bedsNeeded} beds needed, ${bedsProvided} provided. Add a room or choose a larger room type.`
      : null,
  };
}

