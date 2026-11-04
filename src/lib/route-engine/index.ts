/**
 * Place-First Route Engine, Stop Sorting, Days Calculation & Fatigue Check
 * Spec §4, ROUTE-01 to ROUTE-08
 */

import { addDays } from "./date-utils";

export interface DestinationStop {
  id: string;
  name: string;
  routeOrderIndex: number;
  lat: number;
  lng: number;
}

export interface SelectedAttractionPackage {
  packageId: string;
  durationHours: number;
}

export interface RouteStopCalculation {
  destination: DestinationStop;
  calculatedDays: number;
  checkInDate: string;
  checkOutDate: string;
  packages: SelectedAttractionPackage[];
}

/**
 * ROUTE-01: Sorts active stops by route_order_index ascending
 */
export function sortStopsAscending<T extends { destination: DestinationStop }>(stops: T[]): T[] {
  return [...stops].sort(
    (a, b) => a.destination.routeOrderIndex - b.destination.routeOrderIndex
  );
}

/**
 * ROUTE-02: Recommends unselected destinations with minimal absolute index distance to active corridor
 */
export function recommendAdjacentDestinations(
  activeStops: DestinationStop[],
  allDestinations: DestinationStop[],
  limit = 3
): DestinationStop[] {
  const activeIds = new Set(activeStops.map((s) => s.id));
  const candidates = allDestinations.filter((d) => !activeIds.has(d.id));

  if (activeStops.length === 0) {
    return candidates.slice(0, limit);
  }

  return candidates
    .map((candidate) => {
      // Find minimal absolute distance to any active stop
      const minDistance = Math.min(
        ...activeStops.map((active) =>
          Math.abs(active.routeOrderIndex - candidate.routeOrderIndex)
        )
      );
      return { candidate, minDistance };
    })
    .sort((a, b) => a.minDistance - b.minDistance)
    .slice(0, limit)
    .map((item) => item.candidate);
}

/**
 * ROUTE-05: Calculates required stay duration in days for a stop
 * Days = max(1, ceil(sum(duration_hours) / 8.0))
 */
export function calculateStopDays(packages: { durationHours: number }[]): number {
  if (!packages || packages.length === 0) return 1;
  const totalHours = packages.reduce((sum, p) => sum + (p.durationHours || 0), 0);
  return Math.max(1, Math.ceil(totalHours / 8.0));
}

/**
 * ROUTE-06: Date propagation across sorted stops starting from tourStartDate D0
 */
export function propagateTourDates(
  startDate: string,
  stops: { destination: DestinationStop; packages: SelectedAttractionPackage[] }[]
): RouteStopCalculation[] {
  let currentDate = startDate;

  return stops.map((stop) => {
    const days = calculateStopDays(stop.packages);
    const checkInDate = currentDate;
    const checkOutDate = addDays(checkInDate, days);
    currentDate = checkOutDate;

    return {
      destination: stop.destination,
      calculatedDays: days,
      checkInDate,
      checkOutDate,
      packages: stop.packages,
    };
  });
}

/**
 * ROUTE-08: High Transit Fatigue Warning (>5.0 hours or >200 km)
 */
export function checkTransitFatigue(
  distanceKm: number,
  durationHours: number,
  originStop: DestinationStop,
  destStop: DestinationStop,
  allDestinations: DestinationStop[]
) {
  const isFatigued = durationHours > 5.0 || distanceKm > 200;

  if (!isFatigued) {
    return { isFatigued: false, suggestedStopover: null, message: null };
  }

  // Find stopovers whose route_order_index lies between the two stops
  const minIdx = Math.min(originStop.routeOrderIndex, destStop.routeOrderIndex);
  const maxIdx = Math.max(originStop.routeOrderIndex, destStop.routeOrderIndex);

  const potentialStopovers = allDestinations.filter(
    (d) =>
      d.id !== originStop.id &&
      d.id !== destStop.id &&
      d.routeOrderIndex > minIdx &&
      d.routeOrderIndex < maxIdx
  );

  const suggestedStopover = potentialStopovers.length > 0 ? potentialStopovers[0] : null;

  return {
    isFatigued: true,
    suggestedStopover,
    message: `${originStop.name} to ${destStop.name} is about ${durationHours.toFixed(1)} hours (${Math.round(distanceKm)} km) by road. Add ${suggestedStopover ? suggestedStopover.name : "a stopover"} on the way for a more relaxed trip.`,
  };
}

