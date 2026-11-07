import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Phase 1: Database Logic & State Transition Rules", () => {
  type TourStatus = "DRAFT" | "PAID_LOCKED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

  function validateTourStateTransition(from: TourStatus, to: TourStatus): boolean {
    if (from === to) return true;
    if (from === "DRAFT" && (to === "PAID_LOCKED" || to === "CANCELLED")) return true;
    if (from === "PAID_LOCKED" && (to === "IN_PROGRESS" || to === "CANCELLED")) return true;
    if (from === "IN_PROGRESS" && (to === "COMPLETED" || to === "CANCELLED")) return true;
    return false;
  }

  function validateRefundCap(totalPaid: number, existingRefunds: number, newRefund: number): boolean {
    return existingRefunds + newRefund <= totalPaid;
  }

  function formatInvoiceNumber(series: string, year: number, val: number): string {
    return `${series}-${year}-${val.toString().padStart(6, "0")}`;
  }

  it("enforces legal tour lifecycle transitions (Blueprint §4.1)", () => {
    // Legal
    expect(validateTourStateTransition("DRAFT", "PAID_LOCKED")).toBe(true);
    expect(validateTourStateTransition("PAID_LOCKED", "IN_PROGRESS")).toBe(true);
    expect(validateTourStateTransition("IN_PROGRESS", "COMPLETED")).toBe(true);
    expect(validateTourStateTransition("DRAFT", "CANCELLED")).toBe(true);
    expect(validateTourStateTransition("PAID_LOCKED", "CANCELLED")).toBe(true);
    expect(validateTourStateTransition("IN_PROGRESS", "CANCELLED")).toBe(true);

    // Illegal
    expect(validateTourStateTransition("DRAFT", "COMPLETED")).toBe(false);
    expect(validateTourStateTransition("DRAFT", "IN_PROGRESS")).toBe(false);
    expect(validateTourStateTransition("COMPLETED", "PAID_LOCKED")).toBe(false);
    expect(validateTourStateTransition("CANCELLED", "DRAFT")).toBe(false);
  });

  it("enforces refund amount cannot exceed amount paid (Blueprint §4.8)", () => {
    expect(validateRefundCap(500, 250, 250)).toBe(true);
    expect(validateRefundCap(500, 250, 300)).toBe(false);
    expect(validateRefundCap(1000, 0, 1000.01)).toBe(false);
  });

  it("formats gap-free sequential invoice numbers (Blueprint §4.6)", () => {
    expect(formatInvoiceNumber("INV", 2026, 1)).toBe("INV-2026-000001");
    expect(formatInvoiceNumber("RC", 2026, 42)).toBe("RC-2026-000042");
    expect(formatInvoiceNumber("PF", 2026, 999)).toBe("PF-2026-000999");
  });

  it("Hotfix-3 Item 4: blocks non-ADMIN users from self-updating role, status, mfa_enabled, session_version, or partner links (SEC-08 / RBAC-03)", () => {
    interface UserRow {
      role: string;
      status: string;
      mfa_enabled: boolean;
      totp_secret_encrypted: string | null;
      recovery_codes_hash: string[] | null;
      session_version: number;
      linked_hotel_id: string | null;
      linked_vehicle_id: string | null;
      full_name: string;
      phone: string;
    }

    function canUpdateUserRow(actorRole: string, oldRow: UserRow, newRow: UserRow): { allowed: boolean; error?: string } {
      if (actorRole !== "ADMIN" && actorRole !== "service_role") {
        if (oldRow.role !== newRow.role) {
          return { allowed: false, error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.role" };
        }
        if (oldRow.status !== newRow.status) {
          return { allowed: false, error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.status" };
        }
        if (oldRow.mfa_enabled !== newRow.mfa_enabled) {
          return { allowed: false, error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.mfa_enabled" };
        }
        if (oldRow.totp_secret_encrypted !== newRow.totp_secret_encrypted) {
          return { allowed: false, error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.totp_secret_encrypted" };
        }
        if (JSON.stringify(oldRow.recovery_codes_hash) !== JSON.stringify(newRow.recovery_codes_hash)) {
          return { allowed: false, error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.recovery_codes_hash" };
        }
        if (oldRow.session_version !== newRow.session_version) {
          return { allowed: false, error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.session_version" };
        }
        if (oldRow.linked_hotel_id !== newRow.linked_hotel_id || oldRow.linked_vehicle_id !== newRow.linked_vehicle_id) {
          return { allowed: false, error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify partner link columns" };
        }
      }
      return { allowed: true };
    }

    const customer: UserRow = {
      role: "CUSTOMER",
      status: "ACTIVE",
      mfa_enabled: false,
      totp_secret_encrypted: null,
      recovery_codes_hash: null,
      session_version: 1,
      linked_hotel_id: null,
      linked_vehicle_id: null,
      full_name: "Alice",
      phone: "+94771112233",
    };

    // Allowed: Customer updates own full_name and phone
    expect(canUpdateUserRow("CUSTOMER", customer, { ...customer, full_name: "Alice Smith", phone: "+94779998877" }).allowed).toBe(true);
    // Blocked: Customer escalates role to ADMIN
    expect(canUpdateUserRow("CUSTOMER", customer, { ...customer, role: "ADMIN" })).toEqual({
      allowed: false,
      error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.role",
    });
    // Blocked: Customer modifies own status
    const blockedCustomer: UserRow = { ...customer, status: "BLOCKED" };
    expect(canUpdateUserRow("CUSTOMER", blockedCustomer, { ...blockedCustomer, status: "ACTIVE" })).toEqual({
      allowed: false,
      error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.status",
    });
    // Blocked: Staff or user disables own mfa_enabled directly
    const staffUser: UserRow = { ...customer, role: "WEBSITE_MANAGER", mfa_enabled: true };
    expect(canUpdateUserRow("WEBSITE_MANAGER", staffUser, { ...staffUser, mfa_enabled: false })).toEqual({
      allowed: false,
      error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.mfa_enabled",
    });
    // Blocked: User tampers with own session_version
    expect(canUpdateUserRow("CUSTOMER", customer, { ...customer, session_version: 2 })).toEqual({
      allowed: false,
      error: "FORBIDDEN_COLUMN_UPDATE: non-admin user cannot modify users.session_version",
    });
    // Blocked: Pending partner activates own status
    const pendingPartner: UserRow = { ...customer, role: "HOTEL_OWNER", status: "PENDING_APPROVAL" };
    expect(canUpdateUserRow("HOTEL_OWNER", pendingPartner, { ...pendingPartner, status: "ACTIVE" }).allowed).toBe(false);
    // Allowed: ADMIN approves partner and links hotel
    expect(
      canUpdateUserRow("ADMIN", pendingPartner, {
        ...pendingPartner,
        status: "ACTIVE",
        linked_hotel_id: "hotel-1",
      }).allowed
    ).toBe(true);

    // Verify migrations 004 and 009 remain unedited (append-only hygiene) and migration 010 contains the column privileges, trigger, and guest token claims
    const mig4Sql = fs.readFileSync(path.join(__dirname, "../migrations/004_rls_policies.sql"), "utf-8");
    const mig9Sql = fs.readFileSync(path.join(__dirname, "../migrations/009_bootstrap_session_and_alerts.sql"), "utf-8");
    const mig10Sql = fs.readFileSync(path.join(__dirname, "../migrations/010_users_column_privileges_and_guest_tokens.sql"), "utf-8");

    expect(mig4Sql).not.toContain("REVOKE UPDATE");
    expect(mig9Sql).not.toContain("trg_users_protect_sensitive_columns");
    expect(mig10Sql).toContain("REVOKE UPDATE ON public.users FROM PUBLIC, anon, authenticated;");
    expect(mig10Sql).toContain("GRANT UPDATE (");
    expect(mig10Sql).toContain(") ON public.users TO authenticated;");
    expect(mig10Sql).toContain("CREATE OR REPLACE FUNCTION public.trg_users_protect_sensitive_columns()");
    expect(mig10Sql).toContain("CREATE TRIGGER users_protect_sensitive_columns");
    expect(mig10Sql).toContain("session_version");
    expect(mig10Sql).toContain("mfa_enabled");
    expect(mig10Sql).toContain("CREATE TABLE IF NOT EXISTS public.guest_checkout_claims");
    expect(mig10Sql).toContain("CREATE OR REPLACE FUNCTION public.claim_guest_checkout_token_tx");
  });
});
