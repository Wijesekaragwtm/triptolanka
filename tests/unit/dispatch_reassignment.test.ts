import { describe, it, expect } from 'vitest';
import {
  findBackupVehicles,
  findAlternativeHotels,
  canTransitionMilestone,
  VehicleRequirement,
  HotelRequirement,
} from '@/lib/dispatch/reassignment';
import { BackupVehicleCandidate, AlternativeHotelCandidate } from '@/lib/dispatch/types';

describe('Dispatch and Reassignment Engine (Phase 7)', () => {
  const mockFleet: BackupVehicleCandidate[] = [
    {
      id: 'v-1',
      ownerId: 'vo-1',
      plateNumber: 'WP-CAB-1234',
      category: 'SEDAN',
      seatingCapacity: 4,
      largeBagCapacity: 2,
      insuranceExpiryDate: '2027-12-31',
      isBlackedOut: false,
      isAssigned: false,
    },
    {
      id: 'v-2',
      ownerId: 'vo-2',
      plateNumber: 'WP-VAN-5678',
      category: 'MINIVAN',
      seatingCapacity: 6,
      largeBagCapacity: 4,
      insuranceExpiryDate: '2027-06-30',
      isBlackedOut: false,
      isAssigned: false,
    },
    {
      id: 'v-3',
      ownerId: 'vo-3',
      plateNumber: 'WP-HIACE-9012',
      category: 'VAN_HIGH_ROOF',
      seatingCapacity: 10,
      largeBagCapacity: 8,
      insuranceExpiryDate: '2027-01-01',
      isBlackedOut: false,
      isAssigned: false,
    },
    {
      id: 'v-4-expired',
      ownerId: 'vo-4',
      plateNumber: 'WP-EXP-0000',
      category: 'MINIVAN',
      seatingCapacity: 6,
      largeBagCapacity: 4,
      insuranceExpiryDate: '2026-01-01', // Expired for a 2026-10 tour
      isBlackedOut: false,
      isAssigned: false,
    },
    {
      id: 'v-5-busy',
      ownerId: 'vo-5',
      plateNumber: 'WP-BUSY-1111',
      category: 'MINIVAN',
      seatingCapacity: 6,
      largeBagCapacity: 4,
      insuranceExpiryDate: '2027-12-31',
      isBlackedOut: false,
      isAssigned: true, // Already assigned
    },
  ];

  it('selects valid backup vehicles meeting seat, bag, and insurance requirements', () => {
    const req: VehicleRequirement = {
      category: 'MINIVAN',
      seatsNeeded: 5,
      bagsNeeded: 3,
      tourStartDate: '2026-11-01',
      tourEndDate: '2026-11-08',
    };

    const matches = findBackupVehicles(mockFleet, req);
    expect(matches.length).toBe(2);
    // Exact category match (MINIVAN) should rank first
    expect(matches[0].id).toBe('v-2');
    expect(matches[0].category).toBe('MINIVAN');
    // Larger vehicle (VAN_HIGH_ROOF) can also fit but ranks second
    expect(matches[1].id).toBe('v-3');
  });

  it('excludes expired insurance and already assigned vehicles from backup pool', () => {
    const req: VehicleRequirement = {
      category: 'MINIVAN',
      seatsNeeded: 4,
      bagsNeeded: 2,
      tourStartDate: '2026-11-01',
      tourEndDate: '2026-11-08',
    };

    const matches = findBackupVehicles(mockFleet, req);
    const ids = matches.map((m) => m.id);
    expect(ids).not.toContain('v-4-expired');
    expect(ids).not.toContain('v-5-busy');
  });

  it('finds alternative hotels in same destination with driver quarters priority', () => {
    const mockHotels: AlternativeHotelCandidate[] = [
      {
        id: 'h-kandy-3star',
        destinationId: 'dest-kandy',
        name: 'Kandy Lake View',
        starRating: 3,
        availableRooms: 5,
        providesDriverQuarters: false,
        isBlackedOut: false,
      },
      {
        id: 'h-kandy-4star-noquarters',
        destinationId: 'dest-kandy',
        name: 'Hilltop Retreat',
        starRating: 4,
        availableRooms: 4,
        providesDriverQuarters: false,
        isBlackedOut: false,
      },
      {
        id: 'h-kandy-4star-quarters',
        destinationId: 'dest-kandy',
        name: 'Grand Kandyan Luxury',
        starRating: 4,
        availableRooms: 3,
        providesDriverQuarters: true,
        isBlackedOut: false,
      },
      {
        id: 'h-galle-5star',
        destinationId: 'dest-galle', // Different destination
        name: 'Galle Fort Palace',
        starRating: 5,
        availableRooms: 10,
        providesDriverQuarters: true,
        isBlackedOut: false,
      },
    ];

    const req: HotelRequirement = {
      destinationId: 'dest-kandy',
      minStarRating: 4,
      roomsNeeded: 2,
      requiresDriverQuarters: true,
      tourStartDate: '2026-11-01',
      tourEndDate: '2026-11-03',
    };

    const matches = findAlternativeHotels(mockHotels, req);
    expect(matches.length).toBe(2);
    // Hotel providing driver quarters must rank first
    expect(matches[0].id).toBe('h-kandy-4star-quarters');
    expect(matches[1].id).toBe('h-kandy-4star-noquarters');
  });

  it('validates sequential milestone state machine (RBAC-15)', () => {
    expect(canTransitionMilestone('SCHEDULED', 'ARRIVED_BIA')).toBe(true);
    expect(canTransitionMilestone('ARRIVED_BIA', 'GUEST_PICKED_UP')).toBe(true);
    expect(canTransitionMilestone('GUEST_PICKED_UP', 'EN_ROUTE')).toBe(true);
    expect(canTransitionMilestone('EN_ROUTE', 'STOP_ARRIVED')).toBe(true);
    expect(canTransitionMilestone('STOP_ARRIVED', 'TOUR_COMPLETED')).toBe(true);

    // Illegal jumps
    expect(canTransitionMilestone('SCHEDULED', 'TOUR_COMPLETED')).toBe(false);
    expect(canTransitionMilestone('ARRIVED_BIA', 'STOP_ARRIVED')).toBe(false);
    expect(canTransitionMilestone('TOUR_COMPLETED', 'SCHEDULED')).toBe(false);
  });
});
