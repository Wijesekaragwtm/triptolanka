/**
 * Dispatch and Partner Projection Types
 * Strictly enforces RBAC-11 (Hotel masking) and RBAC-14 (Vehicle masking).
 */

export type MilestoneType = 
  | 'SCHEDULED'
  | 'ARRIVED_BIA'
  | 'GUEST_PICKED_UP'
  | 'EN_ROUTE'
  | 'STOP_ARRIVED'
  | 'TOUR_COMPLETED';

export type HotelConfirmationStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';
export type VehicleDispatchStatus = 'ASSIGNED' | 'CONFIRMED' | 'BREAKDOWN_REPORTED' | 'REASSIGNED' | 'COMPLETED';

/**
 * RBAC-11 Hotel Partner Arrival Projection
 * Strips: email, billing addresses, passport numbers, total booking price.
 */
export interface HotelPartnerArrival {
  tourStopId: string;
  hotelId: string;
  hotelOwnerId: string;
  bookingRef: string;
  leadGuestFirstName: string;
  adults: number;
  children: number;
  infants: number;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  eta: string; // e.g. "14:30"
  roomTypeId: string;
  roomTypeName: string;
  roomQty: number;
  beddingPref: 'KING' | 'TWIN' | 'EXTRA_BED' | 'NONE';
  mealPlan: 'ROOM_ONLY' | 'BB' | 'HB' | 'FB' | 'ALL_INCLUSIVE';
  dietaryFlags: string[];
  specialOccasion?: string;
  providesDriverQuarters: boolean;
  status: HotelConfirmationStatus;
}

/**
 * RBAC-14 Vehicle Partner Assignment Projection
 * Strips: email, billing address, total booking price, passport numbers.
 * WhatsApp phone is ONLY visible when tour is actively in progress.
 */
export interface VehiclePartnerAssignment {
  tourStopId: string;
  vehicleId: string;
  vehicleOwnerId: string;
  bookingRef: string;
  guestFirstName: string;
  guestWhatsApp?: string; // Masked out if tour not active today
  startDate: string;
  endDate: string;
  pickupMode: 'AIRPORT' | 'LOCAL_HOTEL';
  pickupAddress: string;
  arrivalFlightNo?: string;
  arrivalTime?: string;
  departureFlightNo?: string;
  departureTime?: string;
  pagingBoardName: string;
  adults: number;
  children: number;
  infants: number;
  largeSuitcases: number;
  cabinBags: number;
  oversizedGear: boolean;
  childSeatRequired: boolean;
  stopIndex: number;
  destinationName: string;
  calculatedDays: number;
  dispatchStatus: VehicleDispatchStatus;
  currentMilestone: MilestoneType;
}

export interface BackupVehicleCandidate {
  id: string;
  ownerId: string;
  plateNumber: string;
  category: 'SEDAN' | 'MINIVAN' | 'VAN_HIGH_ROOF' | 'MINI_COACH' | 'COACH';
  seatingCapacity: number;
  largeBagCapacity: number;
  insuranceExpiryDate: string;
  isBlackedOut: boolean;
  isAssigned: boolean;
}

export interface AlternativeHotelCandidate {
  id: string;
  destinationId: string;
  name: string;
  starRating: number;
  availableRooms: number;
  providesDriverQuarters: boolean;
  isBlackedOut: boolean;
}
