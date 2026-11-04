import { describe, it, expect } from "vitest";
import {
  validateCancellationPolicy,
  calculateCancellationRefund,
  generateCustomerPolicyText,
  CancellationTier,
} from "@/lib/cancellation/policy-engine";

describe("Phase 4: Cancellation Policy Validation & Dynamic Engine (Blueprint §4.3)", () => {
  const validTiers: CancellationTier[] = [
    { minDaysBefore: 30, refundPercent: 100, label: "30+ days: 100%" },
    { minDaysBefore: 15, refundPercent: 50, label: "15-29 days: 50%" },
    { minDaysBefore: 7, refundPercent: 25, label: "7-14 days: 25%" },
    { minDaysBefore: 0, refundPercent: 0, label: "0-6 days: 0%" },
  ];

  it("validates legal tier configuration", () => {
    const res = validateCancellationPolicy(validTiers);
    expect(res.isValid).toBe(true);
    expect(res.errors.length).toBe(0);
  });

  it("rejects policy missing required 0-day catch-all tier", () => {
    const invalid = [
      { minDaysBefore: 30, refundPercent: 100, label: "30+ days" },
      { minDaysBefore: 10, refundPercent: 50, label: "10+ days" },
    ];
    const res = validateCancellationPolicy(invalid);
    expect(res.isValid).toBe(false);
    expect(res.errors).toContain("Missing required 0-day catch-all tier (min_days_before = 0).");
  });

  it("rejects policy with duplicate day thresholds", () => {
    const invalid = [
      { minDaysBefore: 30, refundPercent: 100, label: "30+ days" },
      { minDaysBefore: 30, refundPercent: 80, label: "Duplicate 30 days" },
      { minDaysBefore: 0, refundPercent: 0, label: "0 days" },
    ];
    const res = validateCancellationPolicy(invalid);
    expect(res.isValid).toBe(false);
    expect(res.errors).toContain("Duplicate threshold found for 30 days before.");
  });

  it("rejects policy where refund decreases with more notice (non-decreasing violation)", () => {
    const invalid = [
      { minDaysBefore: 30, refundPercent: 40, label: "30+ days notice" },
      { minDaysBefore: 10, refundPercent: 80, label: "10+ days notice" }, // More refund with less notice is illegal
      { minDaysBefore: 0, refundPercent: 0, label: "0 days notice" },
    ];
    const res = validateCancellationPolicy(invalid);
    expect(res.isValid).toBe(false);
    expect(res.errors.some((e) => e.includes("Invalid refund progression"))).toBe(true);
  });

  it("accurately calculates refunds for varying cancellation notice windows", () => {
    expect(calculateCancellationRefund(35, validTiers, 2000).refundPercent).toBe(100);
    expect(calculateCancellationRefund(35, validTiers, 2000).refundAmountUsd).toBe(2000);

    expect(calculateCancellationRefund(20, validTiers, 2000).refundPercent).toBe(50);
    expect(calculateCancellationRefund(20, validTiers, 2000).refundAmountUsd).toBe(1000);

    expect(calculateCancellationRefund(8, validTiers, 2000).refundPercent).toBe(25);
    expect(calculateCancellationRefund(8, validTiers, 2000).refundAmountUsd).toBe(500);

    expect(calculateCancellationRefund(2, validTiers, 2000).refundPercent).toBe(0);
    expect(calculateCancellationRefund(2, validTiers, 2000).refundAmountUsd).toBe(0);
  });

  it("generates dynamic customer-facing policy copy (never hard-coded)", () => {
    const text = generateCustomerPolicyText(validTiers);
    expect(text).toContain("30 days or more before tour start: 100% refund.");
    expect(text).toContain("15 days or more before tour start: 50% refund.");
    expect(text).toContain("Within 0 to 6 days or no-show: 0% refund.");
  });
});

