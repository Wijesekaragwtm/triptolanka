/**
 * QR Voucher Engine (OPS-07, OPS-08)
 * Generates and verifies HMAC-SHA256 signed voucher tokens.
 * Produces role-based masked projections upon scan.
 */

import { generateHmacSha256, constantTimeCompare } from '../security/crypto';

export interface VoucherPayload {
  bookingRef: string;
  leadGuestName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: 'PAID_DEPOSIT' | 'PAID_LOCKED' | 'COMPLETED' | 'CANCELLED';
  signature?: string;
}

export type ScanRole = 'PUBLIC' | 'HOTEL_OWNER' | 'VEHICLE_OWNER' | 'ADMIN';

export interface VerifiedVoucherProjection {
  isValid: boolean;
  bookingRef: string;
  leadGuestName: string;
  tourDates: { start: string; end: string };
  status: string;
  hotelDetails?: {
    checkInDate: string;
    checkOutDate: string;
    roomType: string;
    mealPlan: string;
  };
  vehicleDetails?: {
    pickupMode: string;
    pickupTime: string;
    flightNo?: string;
  };
  financials?: {
    totalPaidUsd: number;
    balanceDueUsd: number;
  };
}

/**
 * Creates an HMAC signed string for a voucher
 */
export function createVoucherSignature(bookingRef: string, leadGuestName: string, startDate: string, secret: string): string {
  const content = `${bookingRef}:${leadGuestName}:${startDate}`;
  return generateHmacSha256(content, secret);
}

/**
 * Validates the HMAC signature of a voucher token
 */
export function verifyVoucherToken(
  bookingRef: string,
  leadGuestName: string,
  startDate: string,
  providedSignature: string,
  secret: string
): boolean {
  const expectedSignature = createVoucherSignature(bookingRef, leadGuestName, startDate, secret);
  return constantTimeCompare(providedSignature, expectedSignature);
}

/**
 * Role-Based Masking for scanned voucher (OPS-08)
 */
export function projectVoucherForRole(
  payload: VoucherPayload,
  role: ScanRole,
  fullData: {
    roomType: string;
    mealPlan: string;
    pickupMode: string;
    pickupTime: string;
    flightNo?: string;
    totalPaidUsd: number;
    balanceDueUsd: number;
  }
): VerifiedVoucherProjection {
  const base: VerifiedVoucherProjection = {
    isValid: true,
    bookingRef: payload.bookingRef,
    leadGuestName: payload.leadGuestName.split(' ')[0], // First name by default
    tourDates: { start: payload.startDate, end: payload.endDate },
    status: payload.status,
  };

  switch (role) {
    case 'ADMIN':
      return {
        ...base,
        leadGuestName: payload.leadGuestName,
        hotelDetails: {
          checkInDate: payload.startDate,
          checkOutDate: payload.endDate,
          roomType: fullData.roomType,
          mealPlan: fullData.mealPlan,
        },
        vehicleDetails: {
          pickupMode: fullData.pickupMode,
          pickupTime: fullData.pickupTime,
          flightNo: fullData.flightNo,
        },
        financials: {
          totalPaidUsd: fullData.totalPaidUsd,
          balanceDueUsd: fullData.balanceDueUsd,
        },
      };

    case 'HOTEL_OWNER':
      return {
        ...base,
        hotelDetails: {
          checkInDate: payload.startDate,
          checkOutDate: payload.endDate,
          roomType: fullData.roomType,
          mealPlan: fullData.mealPlan,
        },
        // Strictly omit financials and vehicle data per RBAC-11
      };

    case 'VEHICLE_OWNER':
      return {
        ...base,
        vehicleDetails: {
          pickupMode: fullData.pickupMode,
          pickupTime: fullData.pickupTime,
          flightNo: fullData.flightNo,
        },
        // Strictly omit financials and hotel data per RBAC-14
      };

    case 'PUBLIC':
    default:
      // Public / guest scan shows verified authenticity and dates only
      return base;
  }
}
