import { describe, it, expect } from 'vitest';
import {
  createVoucherSignature,
  verifyVoucherToken,
  projectVoucherForRole,
  VoucherPayload,
} from '@/lib/voucher/qr-voucher';
import {
  calculateRailwayBookingWindow,
  getRailwayQueueStatus,
} from '@/lib/operations/railway-queue';
import { encryptPii, decryptPii } from '@/lib/security/crypto';

describe('Voucher, Security & Operations Engine (Phase 8)', () => {
  const SECRET = 'test-secret-voucher-key-32bytes!';
  const PII_SECRET = 'pii-encryption-key-for-test-32b!';

  it('generates and verifies HMAC-SHA256 signatures for QR vouchers (OPS-07)', () => {
    const sig = createVoucherSignature('PL-2026-8812', 'Marcus Vance', '2026-11-15', SECRET);
    expect(sig).toBeDefined();
    expect(sig.length).toBe(64); // SHA-256 hex string

    // Correct verification
    const isValid = verifyVoucherToken('PL-2026-8812', 'Marcus Vance', '2026-11-15', sig, SECRET);
    expect(isValid).toBe(true);

    // Tampered booking ref fails
    const isTampered = verifyVoucherToken('PL-2026-9999', 'Marcus Vance', '2026-11-15', sig, SECRET);
    expect(isTampered).toBe(false);

    // Wrong secret fails
    const isWrongSecret = verifyVoucherToken('PL-2026-8812', 'Marcus Vance', '2026-11-15', sig, 'wrong-secret');
    expect(isWrongSecret).toBe(false);
  });

  it('enforces role-based masked projections for scanned vouchers (OPS-08)', () => {
    const payload: VoucherPayload = {
      bookingRef: 'PL-2026-8812',
      leadGuestName: 'Marcus Vance',
      startDate: '2026-11-15',
      endDate: '2026-11-22',
      status: 'PAID_LOCKED',
    };

    const fullData = {
      roomType: 'Deluxe Forest Pavilion',
      mealPlan: 'HB',
      pickupMode: 'AIRPORT',
      pickupTime: '08:15',
      flightNo: 'UL 504',
      totalPaidUsd: 1450,
      balanceDueUsd: 0,
    };

    // Public scan: lead first name and tour dates only
    const publicProj = projectVoucherForRole(payload, 'PUBLIC', fullData);
    expect(publicProj.leadGuestName).toBe('Marcus');
    expect(publicProj.hotelDetails).toBeUndefined();
    expect(publicProj.financials).toBeUndefined();

    // Hotel partner scan: room type and meal plan only, NO pricing, NO vehicle info (RBAC-11)
    const hotelProj = projectVoucherForRole(payload, 'HOTEL_OWNER', fullData);
    expect(hotelProj.hotelDetails?.roomType).toBe('Deluxe Forest Pavilion');
    expect(hotelProj.vehicleDetails).toBeUndefined();
    expect(hotelProj.financials).toBeUndefined();

    // Vehicle partner scan: pickup flight and time only, NO pricing, NO hotel info (RBAC-14)
    const vehicleProj = projectVoucherForRole(payload, 'VEHICLE_OWNER', fullData);
    expect(vehicleProj.vehicleDetails?.flightNo).toBe('UL 504');
    expect(vehicleProj.hotelDetails).toBeUndefined();
    expect(vehicleProj.financials).toBeUndefined();

    // Admin scan: full access
    const adminProj = projectVoucherForRole(payload, 'ADMIN', fullData);
    expect(adminProj.financials?.totalPaidUsd).toBe(1450);
    expect(adminProj.hotelDetails).toBeDefined();
    expect(adminProj.vehicleDetails).toBeDefined();
  });

  it('calculates 30-day Railway Ticket Queue window and T-31 day alert (OPS-06)', () => {
    // Journey on 2026-11-15
    const window = calculateRailwayBookingWindow('2026-11-15');
    // 30 days prior: 2026-10-16
    expect(window.ticketReleaseDate).toBe('2026-10-16');
    // 31 days prior: 2026-10-15
    expect(window.tMinus31AlertDate).toBe('2026-10-15');

    // On T-32 days: UPCOMING
    expect(getRailwayQueueStatus('2026-11-15', '2026-10-14')).toBe('UPCOMING');
    // On T-31 days: ALERT_T_MINUS_31
    expect(getRailwayQueueStatus('2026-11-15', '2026-10-15')).toBe('ALERT_T_MINUS_31');
    // On T-30 days: OPEN_READY_TO_BOOK
    expect(getRailwayQueueStatus('2026-11-15', '2026-10-16')).toBe('OPEN_READY_TO_BOOK');
  });

  it('encrypts and decrypts passenger passport data with AES-256-GCM (FLOW-14, OPS-07)', () => {
    const passportNumber = 'N987654321';
    const encrypted = encryptPii(passportNumber, PII_SECRET);
    expect(encrypted).not.toBe(passportNumber);
    expect(encrypted).toContain(':'); // iv:authTag:cipher

    const decrypted = decryptPii(encrypted, PII_SECRET);
    expect(decrypted).toBe(passportNumber);
  });
});
