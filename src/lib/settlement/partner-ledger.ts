/**
 * Partner Ledger, Tipping, and Net Profit Engine (OPS-15, PRICE-17)
 */
import crypto from "crypto";

export interface CostBreakdown {
  hotelNetCostUsd: number;
  vehicleNetCostUsd: number;
  activityPermitCostUsd: number;
  driverBattaUsd: number;
  gatewayFeeUsd: number; // e.g. 2.6% for PayHere or Stripe
}

export interface PartnerLedgerEntry {
  id: string;
  partnerUserId: string;
  partnerType: "HOTEL" | "VEHICLE";
  tourBookingRef: string;
  type: "TOUR_PAYOUT" | "CHAUFFEUR_TIP" | "ADJUSTMENT";
  amountUsd: number;
  description: string;
  createdAt: string;
}

export interface PartnerPayoutBatch {
  batchId: string;
  partnerUserId: string;
  periodStart: string;
  periodEnd: string;
  totalPayoutUsd: number;
  entriesCount: number;
  status: "DRAFT" | "APPROVED" | "DISBURSED";
}

/**
 * Calculates estimated net profit for a tour (PRICE-17)
 * tours.estimated_net_profit_usd = FinalTourTotal - TotalDirectCosts
 */
export function calculateTourNetProfit(
  finalTourTotalUsd: number,
  costs: CostBreakdown
): number {
  const totalDirectCosts =
    costs.hotelNetCostUsd +
    costs.vehicleNetCostUsd +
    costs.activityPermitCostUsd +
    costs.driverBattaUsd +
    costs.gatewayFeeUsd;

  return Math.round((finalTourTotalUsd - totalDirectCosts) * 100) / 100;
}

/**
 * Credits a digital chauffeur tip to the vehicle partner's ledger (OPS-15, QUAL-04)
 * Invariant: 100% of customer tip is passed to the chauffeur without platform deduction.
 */
export function recordChauffeurTip(
  partnerUserId: string,
  tourBookingRef: string,
  tipAmountUsd: number
): PartnerLedgerEntry {
  if (tipAmountUsd <= 0) {
    throw new Error("Tip amount must be positive");
  }

  return {
    id: `tip-${crypto.randomUUID()}`,
    partnerUserId,
    partnerType: "VEHICLE",
    tourBookingRef,
    type: "CHAUFFEUR_TIP",
    amountUsd: tipAmountUsd,
    description: `100% guest tip for booking ${tourBookingRef}`,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Aggregates pending partner ledger entries into a payout batch
 */
export function generatePayoutBatch(
  partnerUserId: string,
  entries: PartnerLedgerEntry[],
  periodStart: string,
  periodEnd: string
): PartnerPayoutBatch {
  const totalPayoutUsd = entries.reduce((sum, e) => sum + e.amountUsd, 0);

  return {
    batchId: `BATCH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    partnerUserId,
    periodStart,
    periodEnd,
    totalPayoutUsd: Math.round(totalPayoutUsd * 100) / 100,
    entriesCount: entries.length,
    status: "APPROVED",
  };
}
