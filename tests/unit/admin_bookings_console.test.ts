/**
 * Admin Bookings Console & Operations Service Unit Tests (Step 2, Migration 014)
 * Architecture & Invariants: docs/ADMIN_BOOKINGS_DESIGN.md, Owner Decisions Q1 - Q5, DEC-014
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  getAdminBookingsConsoleData,
  assignChauffeurToBooking,
  recordPartnerConfirmationToBooking,
  recordAdminBankWirePayment,
  processAdminCancellationAndRefund,
  revealTravelerWhatsAppContact,
  resetAdminBookingsTestStore,
  getTestAuditLogs,
  setMockAuditFailure,
} from "@/lib/bookings/admin-bookings-service";
import { SessionPayload } from "@/lib/auth/session";

function makeSession(role: SessionPayload["role"], email = "test@pearlians.com"): SessionPayload {
  return {
    userId: `usr-${role.toLowerCase()}-001`,
    name: "Test Staff User",
    email,
    role,
    status: "ACTIVE",
    sessionVersion: 1,
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
}

describe("Step 2: Admin Bookings Console & Partner Operations (Migration 014, PR-G7)", () => {
  beforeEach(() => {
    resetAdminBookingsTestStore();
  });

  describe("1. RBAC Access Control & Role Segregation", () => {
    it("allows ADMIN and WEBSITE_MANAGER to access bookings console data", async () => {
      const adminSession = makeSession("ADMIN");
      const managerSession = makeSession("WEBSITE_MANAGER");

      const adminData = await getAdminBookingsConsoleData({ session: adminSession });
      expect(adminData).toHaveProperty("metrics");
      expect(adminData).toHaveProperty("bookings");

      const managerData = await getAdminBookingsConsoleData({ session: managerSession });
      expect(managerData).toHaveProperty("metrics");
      expect(managerData).toHaveProperty("bookings");
    });

    it("blocks CUSTOMER, HOTEL_OWNER, and VEHICLE_OWNER from accessing console data", async () => {
      const custSession = makeSession("CUSTOMER");
      const hotelSession = makeSession("HOTEL_OWNER");
      const vehicleSession = makeSession("VEHICLE_OWNER");

      await expect(getAdminBookingsConsoleData({ session: custSession })).rejects.toThrow(/UNAUTHORIZED/);
      await expect(getAdminBookingsConsoleData({ session: hotelSession })).rejects.toThrow(/UNAUTHORIZED/);
      await expect(getAdminBookingsConsoleData({ session: vehicleSession })).rejects.toThrow(/UNAUTHORIZED/);
    });
  });

  describe("2. Chauffeur Guide Allocation & Immutable Audit Log", () => {
    it("assigns chauffeur guide with valid reason and records history", async () => {
      const adminSession = makeSession("ADMIN");

      const result = await assignChauffeurToBooking({
        session: adminSession,
        bookingRef: "PL-2026-8812",
        chauffeurId: "usr-chauffeur-01",
        chauffeurName: "Gamini Silva",
        chauffeurPhone: "+94 77 123 4567",
        chauffeurVehicle: "Toyota KDH (WP CAR-9988)",
        reason: "Allocated senior English-speaking wildlife expert chauffeur",
      });

      expect(result.ok).toBe(true);
      expect(result.message).toContain("Gamini Silva assigned successfully");
    });

    it("rejects chauffeur assignment when reason is missing or shorter than 5 characters", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      await expect(
        assignChauffeurToBooking({
          session: managerSession,
          bookingRef: "PL-2026-8812",
          chauffeurId: "usr-chauffeur-01",
          chauffeurName: "Gamini Silva",
          chauffeurPhone: "+94 77 123 4567",
          chauffeurVehicle: "Toyota KDH",
          reason: "ok", // Too short
        })
      ).rejects.toThrow(/REASON_REQUIRED/);
    });
  });

  describe("3. Supplier Partner Confirmations (tour_partner_confirmations)", () => {
    it("records partner confirmation and returns generated confirmationId", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      const res = await recordPartnerConfirmationToBooking({
        session: managerSession,
        bookingRef: "PL-2026-8812",
        supplierType: "HOTEL",
        supplierId: "hotel-sigiriya-01",
        confirmationMethod: "WHATSAPP",
        contactPerson: "Reservations Desk Manager Sunimal",
        referenceCode: "HERITANCE-CONF-8812",
        notes: "Confirmed 2x Deluxe Ocean suites with complimentary early check-in.",
      });

      expect(res.ok).toBe(true);
      expect(res.confirmationId).toBeDefined();
    });

    it("rejects partner confirmation when confirmation notes are shorter than 5 characters", async () => {
      const adminSession = makeSession("ADMIN");

      await expect(
        recordPartnerConfirmationToBooking({
          session: adminSession,
          bookingRef: "PL-2026-8812",
          supplierType: "VEHICLE",
          confirmationMethod: "PHONE",
          contactPerson: "Fleet Dispatcher",
          notes: "done", // Too short
        })
      ).rejects.toThrow(/NOTES_REQUIRED/);
    });
  });

  describe("4. High-Value Bank Wire Recording (Admin Only, Decision Q2 & Q3)", () => {
    it("blocks WEBSITE_MANAGER from recording bank wire payments", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      await expect(
        recordAdminBankWirePayment({
          session: managerSession,
          bookingRef: "PL-2026-WIRE-01",
          amountUsd: 1500,
          bankReference: "BOC-SWIFT-2026-001",
          proofNote: "Bank statement verified",
        })
      ).rejects.toThrow(/FORBIDDEN/);
    });

    it("for high-value wires (>= $5000), rejects if fresh 6-digit MFA code is missing", async () => {
      const adminSession = makeSession("ADMIN");

      await expect(
        recordAdminBankWirePayment({
          session: adminSession,
          bookingRef: "PL-2026-HIGH-WIRE",
          amountUsd: 7500,
          bankReference: "HSBC-MT103-9912",
          proofNote: "Verified corporate statement",
          // Missing MFA code
          adminReason: "Verified large group wire transfer against corporate MT103 statement",
        })
      ).rejects.toThrow(/MFA_REQUIRED/);
    });

    it("for high-value wires (>= $5000), rejects if typed reason is shorter than 20 characters", async () => {
      const adminSession = makeSession("ADMIN");

      await expect(
        recordAdminBankWirePayment({
          session: adminSession,
          bookingRef: "PL-2026-HIGH-WIRE",
          amountUsd: 7500,
          bankReference: "HSBC-MT103-9912",
          proofNote: "Verified corporate statement",
          mfaCode: "123456",
          adminReason: "Wire paid", // Too short (< 20 chars)
        })
      ).rejects.toThrow(/TYPED_REASON_REQUIRED/);
    });

    it("records high-value wire successfully when valid MFA and >= 20 char reason are provided", async () => {
      const adminSession = makeSession("ADMIN");

      const res = await recordAdminBankWirePayment({
        session: adminSession,
        bookingRef: "PL-2026-HIGH-WIRE",
        amountUsd: 7500,
        bankReference: "HSBC-MT103-9912",
        proofNote: "Verified corporate statement",
        mfaCode: "123456",
        adminReason: "Verified large group wire transfer against corporate MT103 statement",
      });

      expect(res.ok).toBe(true);
      expect(res.status).toBe("PAID_LOCKED");
      expect(res.message).toContain("Bank wire of $7500.00 USD recorded");
    });
  });

  describe("5. Cancellation & Financial Refund Processing (Admin Only, Decision Q2, DEC-014)", () => {
    it("blocks WEBSITE_MANAGER from processing cancellations or financial refunds", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      await expect(
        processAdminCancellationAndRefund({
          session: managerSession,
          bookingRef: "PL-2026-REFUND",
          tourStartDate: "2026-12-01",
          amountPaidUsd: 1800,
          mfaCode: "123456",
          adminReason: "Customer requested cancellation due to family emergency",
        })
      ).rejects.toThrow(/FORBIDDEN/);
    });

    it("rejects cancellation refund if fresh 6-digit MFA code is missing", async () => {
      const adminSession = makeSession("ADMIN");

      await expect(
        processAdminCancellationAndRefund({
          session: adminSession,
          bookingRef: "PL-2026-REFUND",
          tourStartDate: "2026-12-01",
          amountPaidUsd: 1800,
          mfaCode: "", // Missing MFA
          adminReason: "Customer requested cancellation with valid medical proof",
        })
      ).rejects.toThrow(/MFA_REQUIRED/);
    });

    it("rejects cancellation refund if typed reason is shorter than 20 characters", async () => {
      const adminSession = makeSession("ADMIN");

      await expect(
        processAdminCancellationAndRefund({
          session: adminSession,
          bookingRef: "PL-2026-REFUND",
          tourStartDate: "2026-12-01",
          amountPaidUsd: 1800,
          mfaCode: "123456",
          adminReason: "Too short reason",
        })
      ).rejects.toThrow(/TYPED_REASON_REQUIRED/);
    });

    it("fails closed: rejects cancellation refund if active cancellation tiers are not configured (Item 6)", async () => {
      const adminSession = makeSession("ADMIN");
      const futureDate = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

      await expect(
        processAdminCancellationAndRefund({
          session: adminSession,
          bookingRef: "PL-2026-UNCONFIGURED",
          tourStartDate: futureDate,
          amountPaidUsd: 2000,
          mfaCode: "123456",
          adminReason: "Customer requested cancellation with unconfigured policy",
        })
      ).rejects.toThrow("CANCELLATION_POLICY_UNAVAILABLE");
    });

    it("computes dynamic tier refund based on Asia/Colombo calendar days", async () => {
      const adminSession = makeSession("ADMIN");

      // 60 days in advance gives 100% refund per DB seed starting tiers (>= 30 days)
      const futureDate = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

      const res = await processAdminCancellationAndRefund({
        session: adminSession,
        bookingRef: "PL-2026-TIER-REFUND",
        tourStartDate: futureDate,
        amountPaidUsd: 2000,
        mfaCode: "123456",
        adminReason: "Customer requested cancellation well in advance per policy schedule",
        activeTiers: [
          { minDaysBefore: 30, refundPercent: 100, label: "30 days or more before start: 100% refund" },
          { minDaysBefore: 15, refundPercent: 50, label: "15 to 29 days before start: 50% refund" },
          { minDaysBefore: 7, refundPercent: 25, label: "7 to 14 days before start: 25% refund" },
          { minDaysBefore: 0, refundPercent: 0, label: "0 to 6 days before start: 0% refund" },
        ],
      });

      expect(res.ok).toBe(true);
      expect(res.refundPercent).toBe(100);
      expect(res.refundAmountUsd).toBe(2000);
      expect(res.cancellationTierLabel).toContain("100% refund");
    });

    it("refunds 100% of all funds received on Pearlians-initiated force majeure / partner failure (DEC-014, Blueprint §4.3 item 7)", async () => {
      const adminSession = makeSession("ADMIN");

      // Even if tour is tomorrow, force majeure refunds 100% of all funds received
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0];

      const res = await processAdminCancellationAndRefund({
        session: adminSession,
        bookingRef: "PL-2026-FORCE-MAJEURE",
        tourStartDate: tomorrow,
        amountPaidUsd: 2500,
        mfaCode: "123456",
        adminReason: "Unforeseen extreme weather event causing national park and road closure",
        forceMajeure: true,
      });

      expect(res.ok).toBe(true);
      expect(res.refundPercent).toBe(100);
      expect(res.refundAmountUsd).toBe(2500);
      expect(res.cancellationTierLabel).toContain("TripToLanka Force Majeure / Partner Failure (100% Refund)");
    });
  });

  describe("6. Website Manager PII Protection & One-Tap Contact Channel (Decision Q1)", () => {
    it("allows Website Manager to reveal WhatsApp with a valid one-tap reason", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      const res = await revealTravelerWhatsAppContact({
        session: managerSession,
        bookingRef: "PL-2026-8812",
        oneTapReason: "AIRPORT_PICKUP",
      });

      expect(res.whatsappPhone).toBe("+44 7700 900077");
    });

    it("requires typed explanation (>= 10 chars) when contact reason is OTHER", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      await expect(
        revealTravelerWhatsAppContact({
          session: managerSession,
          bookingRef: "PL-2026-8812",
          oneTapReason: "OTHER",
          typedOverrideReason: "short", // < 10 chars
        })
      ).rejects.toThrow(/TYPED_REASON_REQUIRED/);

      const validRes = await revealTravelerWhatsAppContact({
        session: managerSession,
        bookingRef: "PL-2026-8812",
        oneTapReason: "OTHER",
        typedOverrideReason: "Urgent medicine forgotten at hotel check-out",
      });

      expect(validRes.whatsappPhone).toBe("+44 7700 900077");
    });

    it("Item 7: writes audit log row FIRST and fails without returning phone number if audit insert fails", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      // Set audit failure simulation
      setMockAuditFailure(true);

      await expect(
        revealTravelerWhatsAppContact({
          session: managerSession,
          bookingRef: "PL-2026-8812",
          oneTapReason: "EMERGENCY",
        })
      ).rejects.toThrow(/AUDIT_LOG_WRITE_FAILED/);

      // Verify no audit log leaks and phone was never returned
      setMockAuditFailure(false);
      const auditLogs = getTestAuditLogs();
      expect(auditLogs.length).toBe(0);

      // Now successful write
      const successRes = await revealTravelerWhatsAppContact({
        session: managerSession,
        bookingRef: "PL-2026-8812",
        oneTapReason: "EMERGENCY",
      });
      expect(successRes.whatsappPhone).toBe("+44 7700 900077");
      const updatedAudit = getTestAuditLogs();
      expect(updatedAudit.length).toBe(1);
      expect(updatedAudit[0].action).toBe("STAFF_CONTACT_REVEAL");
      expect((updatedAudit[0].details as any).reason).toBe("EMERGENCY");
    });
  });

  describe("7. Website Manager Permission Hardening (Item 5)", () => {
    it("strictly blocks WEBSITE_MANAGER from recording bank wire payments or modifying payment amounts", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      await expect(
        recordAdminBankWirePayment({
          session: managerSession,
          bookingRef: "PL-2026-WM-TEST",
          amountUsd: 1500,
          bankReference: "BOC-WIRE-001",
          proofNote: "Manager trying to record wire",
        })
      ).rejects.toThrow(/FORBIDDEN/);
    });

    it("strictly blocks WEBSITE_MANAGER from executing cancellations and refunds", async () => {
      const managerSession = makeSession("WEBSITE_MANAGER");

      await expect(
        processAdminCancellationAndRefund({
          session: managerSession,
          bookingRef: "PL-2026-WM-TEST",
          tourStartDate: "2026-12-01",
          amountPaidUsd: 2000,
          mfaCode: "123456",
          adminReason: "Manager trying to execute refund override",
        })
      ).rejects.toThrow(/FORBIDDEN/);
    });
  });
});
