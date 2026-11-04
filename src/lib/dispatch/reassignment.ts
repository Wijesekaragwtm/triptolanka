/**
 * Reassignment and Dispatch Engine (OPS-04, OPS-05)
 * Handles 1-click backup vehicle allocation upon breakdown/rejection
 * and alternative hotel reassignment.
 */

import { BackupVehicleCandidate, AlternativeHotelCandidate, MilestoneType } from './types';

export interface VehicleRequirement {
  category: 'SEDAN' | 'MINIVAN' | 'VAN_HIGH_ROOF' | 'MINI_COACH' | 'COACH';
  seatsNeeded: number;
  bagsNeeded: number;
  tourStartDate: string;
  tourEndDate: string;
}

export interface HotelRequirement {
  destinationId: string;
  minStarRating: number;
  roomsNeeded: number;
  requiresDriverQuarters: boolean;
  tourStartDate: string;
  tourEndDate: string;
}

/**
 * Filter and rank backup vehicle candidates (OPS-05)
 * Requirements:
 * 1. Must seat all passengers (seatsNeeded)
 * 2. Must hold all bags (bagsNeeded)
 * 3. Insurance must be valid on the last tour day
 * 4. Not blacked out and not already assigned
 * Rank:
 * Priority 1: Exact category match
 * Priority 2: Smallest adequate capacity (no massive oversized coach for 2 pax)
 */
export function findBackupVehicles(
  fleet: BackupVehicleCandidate[],
  req: VehicleRequirement
): BackupVehicleCandidate[] {
  return fleet
    .filter((v) => {
      if (v.isAssigned || v.isBlackedOut) return false;
      if (v.seatingCapacity < req.seatsNeeded) return false;
      if (v.largeBagCapacity < req.bagsNeeded) return false;
      // Insurance must not expire before tour ends
      if (v.insuranceExpiryDate < req.tourEndDate) return false;
      return true;
    })
    .sort((a, b) => {
      // 1. Prefer exact category match
      const aCategoryMatch = a.category === req.category ? 1 : 0;
      const bCategoryMatch = b.category === req.category ? 1 : 0;
      if (bCategoryMatch !== aCategoryMatch) return bCategoryMatch - aCategoryMatch;

      // 2. Prefer tightest seating fit (minimize waste)
      return a.seatingCapacity - b.seatingCapacity;
    });
}

/**
 * Filter and rank alternative hotel candidates (OPS-04, OPS-05)
 * Requirements:
 * 1. Must be in the same destination
 * 2. Star rating >= required
 * 3. Has sufficient available inventory
 * 4. Not blacked out
 * Rank:
 * Priority 1: Provides driver quarters if requested
 * Priority 2: Star rating proximity
 */
export function findAlternativeHotels(
  hotels: AlternativeHotelCandidate[],
  req: HotelRequirement
): AlternativeHotelCandidate[] {
  return hotels
    .filter((h) => {
      if (h.destinationId !== req.destinationId) return false;
      if (h.isBlackedOut) return false;
      if (h.availableRooms < req.roomsNeeded) return false;
      if (h.starRating < req.minStarRating) return false;
      return true;
    })
    .sort((a, b) => {
      if (req.requiresDriverQuarters) {
        if (a.providesDriverQuarters && !b.providesDriverQuarters) return -1;
        if (!a.providesDriverQuarters && b.providesDriverQuarters) return 1;
      }
      return b.starRating - a.starRating;
    });
}

/**
 * Valid milestone transition sequence (RBAC-15)
 */
export const VALID_MILESTONE_TRANSITIONS: Record<MilestoneType, MilestoneType[]> = {
  SCHEDULED: ['ARRIVED_BIA'],
  ARRIVED_BIA: ['GUEST_PICKED_UP'],
  GUEST_PICKED_UP: ['EN_ROUTE'],
  EN_ROUTE: ['STOP_ARRIVED', 'TOUR_COMPLETED'],
  STOP_ARRIVED: ['EN_ROUTE', 'TOUR_COMPLETED'],
  TOUR_COMPLETED: [],
};

export function canTransitionMilestone(from: MilestoneType, to: MilestoneType): boolean {
  return VALID_MILESTONE_TRANSITIONS[from]?.includes(to) ?? false;
}
