import { describe, it, expect } from 'vitest';
import { formatInvoiceNumber, buildTaxInvoice, InvoiceItem } from '@/lib/settlement/invoicing';
import {
  calculateTourNetProfit,
  recordChauffeurTip,
  generatePayoutBatch,
  CostBreakdown,
  PartnerLedgerEntry,
} from '@/lib/settlement/partner-ledger';
import {
  generateReferralCode,
  validateReferralCode,
  createReviewSubmission,
  ReferralCodeRule,
} from '@/lib/settlement/referrals-reviews';

describe('Post-Tour, Settlement & Retention Engine (Phase 9)', () => {
  it('formats sequential gap-free invoice identifiers (OPS-13)', () => {
    expect(formatInvoiceNumber(2026, 1)).toBe('INV-2026-000001');
    expect(formatInvoiceNumber(2026, 42)).toBe('INV-2026-000042');
    expect(formatInvoiceNumber(2027, 99999)).toBe('INV-2027-099999');
  });

  it('builds a commercial tax invoice with correct subtotal, VAT, and balance due', () => {
    const items: InvoiceItem[] = [
      { description: 'Luxury Van & Chauffeur (7 Days)', quantity: 1, unitPriceUsd: 550, totalUsd: 550 },
      { description: 'Heritance Kandalama (3 Nights HB)', quantity: 1, unitPriceUsd: 600, totalUsd: 600 },
      { description: 'Cultural Triangle Permits (2 Adults, 1 Child)', quantity: 1, unitPriceUsd: 180, totalUsd: 180 },
    ];

    const invoice = buildTaxInvoice(
      2026,
      105,
      'PL-2026-8812',
      'Marcus Vance',
      'United Kingdom',
      items,
      0, // Zero VAT under tourist export scheme or specified rate
      1330 // Fully paid
    );

    expect(invoice.invoiceNumber).toBe('INV-2026-000105');
    expect(invoice.subtotalUsd).toBe(1330);
    expect(invoice.totalAmountUsd).toBe(1330);
    expect(invoice.balanceDueUsd).toBe(0);
  });

  it('computes internal net profit accurately (PRICE-17)', () => {
    const finalTourTotal = 1615; // From golden vector G20
    const costs: CostBreakdown = {
      hotelNetCostUsd: 700,
      vehicleNetCostUsd: 350,
      activityPermitCostUsd: 150,
      driverBattaUsd: 60,
      gatewayFeeUsd: 42, // PayHere ~2.6%
    };

    const profit = calculateTourNetProfit(finalTourTotal, costs);
    // 1615 - (700 + 350 + 150 + 60 + 42) = 1615 - 1302 = 313
    expect(profit).toBe(313);
  });

  it('credits 100% of chauffeur tip to vehicle partner ledger without deductions (OPS-15)', () => {
    const tipEntry = recordChauffeurTip('driver-user-99', 'PL-2026-8812', 50);
    expect(tipEntry.amountUsd).toBe(50);
    expect(tipEntry.type).toBe('CHAUFFEUR_TIP');
    expect(tipEntry.partnerType).toBe('VEHICLE');
  });

  it('aggregates partner entries into approved payout batch', () => {
    const entries: PartnerLedgerEntry[] = [
      {
        id: '1',
        partnerUserId: 'vo-1',
        partnerType: 'VEHICLE',
        tourBookingRef: 'PL-01',
        type: 'TOUR_PAYOUT',
        amountUsd: 400,
        description: 'Tour payout',
        createdAt: '2026-11-01',
      },
      {
        id: '2',
        partnerUserId: 'vo-1',
        partnerType: 'VEHICLE',
        tourBookingRef: 'PL-01',
        type: 'CHAUFFEUR_TIP',
        amountUsd: 50,
        description: 'Tip',
        createdAt: '2026-11-02',
      },
    ];

    const batch = generatePayoutBatch('vo-1', entries, '2026-11-01', '2026-11-30');
    expect(batch.totalPayoutUsd).toBe(450);
    expect(batch.entriesCount).toBe(2);
    expect(batch.status).toBe('APPROVED');
  });

  it('generates and validates "Give $50, Get $50" referral logic (OPS-16)', () => {
    const code = generateReferralCode('user-1', 'Marcus');
    expect(code).toMatch(/^REF-MARCUS-[A-Z0-9]{4}$/);

    const rule: ReferralCodeRule = {
      code,
      referrerUserId: 'user-1',
      refereeDiscountUsd: 50,
      minBookingSpendUsd: 500,
      referrerCreditEarnedUsd: 50,
      isActive: true,
    };

    // Subtotal under $500 fails
    const failCheck = validateReferralCode(rule, 450);
    expect(failCheck.valid).toBe(false);
    expect(failCheck.discountUsd).toBe(0);

    // Subtotal $500 or more succeeds with $50 discount
    const passCheck = validateReferralCode(rule, 1200);
    expect(passCheck.valid).toBe(true);
    expect(passCheck.discountUsd).toBe(50);
  });

  it('creates reviews with mandatory PENDING_APPROVAL moderation status (OPS-16, DB-12)', () => {
    const review = createReviewSubmission(
      'tour-123',
      'PL-2026-8812',
      'cust-1',
      'Marcus Vance',
      5,
      5,
      4,
      'Extraordinary experience in Sigiriya and Ella! Chauffeur Priyantha was superb.'
    );

    expect(review.ratingOverall).toBe(5);
    expect(review.moderationStatus).toBe('PENDING_APPROVAL');
  });
});
