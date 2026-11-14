import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as getFinanceLedger } from "@/app/api/admin/finance/ledger/route";
import { GET as getFinanceExport } from "@/app/api/admin/finance/export/route";
import { SESSION_COOKIE_NAME, signSessionToken, type UserRole } from "@/lib/auth/session";
import { resetRateLimitsForTesting } from "@/lib/security/rate-limit";

function makeSessionCookie(token: string): string {
  return `${SESSION_COOKIE_NAME}=${token}`;
}

async function createRequestWithRole(
  url: string,
  role?: UserRole,
  email = "user@example.com"
): Promise<NextRequest> {
  const reqUrl = new URL(url, "https://triptolanka.lk");
  if (!role) {
    return new NextRequest(reqUrl.toString());
  }

  const token = await signSessionToken({
    userId: `usr-${role.toLowerCase()}-001`,
    email,
    name: `Test ${role}`,
    role,
    status: "ACTIVE",
    sessionVersion: 1,
  });

  return new NextRequest(reqUrl.toString(), {
    headers: {
      cookie: makeSessionCookie(token),
      "x-forwarded-for": "192.168.1.100",
    },
  });
}

describe("Item 1 & Item 2: Admin Finance Ledger and CSV Export Security & Authorization", () => {
  beforeEach(() => {
    resetRateLimitsForTesting();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("GET /api/admin/finance/ledger", () => {
    it("returns 401 when unauthenticated", async () => {
      const req = await createRequestWithRole("https://triptolanka.lk/api/admin/finance/ledger");
      const res = await getFinanceLedger(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toBe("UNAUTHORIZED");
    });

    it("returns 403 when authenticated as WEBSITE_MANAGER", async () => {
      const req = await createRequestWithRole(
        "https://triptolanka.lk/api/admin/finance/ledger",
        "WEBSITE_MANAGER",
        "ops@example.com"
      );
      const res = await getFinanceLedger(req);
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error).toBe("FORBIDDEN");
    });

    it("returns 403 when authenticated as CUSTOMER or PARTNER roles", async () => {
      const forbiddenRoles: UserRole[] = [
        "CUSTOMER",
        "HOTEL_OWNER",
        "VEHICLE_OWNER",
        "INFLUENCER",
      ];

      for (const role of forbiddenRoles) {
        const req = await createRequestWithRole(
          "https://triptolanka.lk/api/admin/finance/ledger",
          role
        );
        const res = await getFinanceLedger(req);
        expect(res.status).toBe(403);
      }
    });

    it("returns 200 with honest summary and entries when authenticated as ADMIN", async () => {
      const req = await createRequestWithRole(
        "https://triptolanka.lk/api/admin/finance/ledger",
        "ADMIN",
        "admin@example.com"
      );
      const res = await getFinanceLedger(req);
      expect(res.status).toBe(200);
      const json = await res.json();

      expect(json.summary).toBeDefined();
      expect(typeof json.summary.totalSettledUsd).toBe("number");
      expect(typeof json.summary.totalPendingUsd).toBe("number");
      expect(typeof json.summary.totalHeldUsd).toBe("number");
      expect(typeof json.summary.totalEntriesCount).toBe("number");
      expect(Array.isArray(json.entries)).toBe(true);
    });
  });

  describe("GET /api/admin/finance/export", () => {
    it("returns 401 when unauthenticated", async () => {
      const req = await createRequestWithRole("https://triptolanka.lk/api/admin/finance/export");
      const res = await getFinanceExport(req);
      expect(res.status).toBe(401);
    });

    it("returns 403 for non-ADMIN roles", async () => {
      const forbiddenRoles: UserRole[] = [
        "WEBSITE_MANAGER",
        "CUSTOMER",
        "HOTEL_OWNER",
        "VEHICLE_OWNER",
        "INFLUENCER",
      ];

      for (const role of forbiddenRoles) {
        const req = await createRequestWithRole(
          "https://triptolanka.lk/api/admin/finance/export",
          role
        );
        const res = await getFinanceExport(req);
        expect(res.status).toBe(403);
      }
    });

    it("returns 200 with CSV content and non-PII headers when authenticated as ADMIN", async () => {
      const req = await createRequestWithRole(
        "https://triptolanka.lk/api/admin/finance/export",
        "ADMIN",
        "admin@example.com"
      );
      const res = await getFinanceExport(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/csv");
      expect(res.headers.get("content-disposition")).toContain("attachment; filename=");

      const csv = await res.text();
      const firstLine = csv.split("\r\n")[0];
      const expectedHeaders = [
        "entry_id",
        "partner_user_id",
        "entity_type",
        "entity_id",
        "tour_id",
        "type",
        "usd_amount",
        "status",
        "eligible_on",
        "created_at",
      ];
      expect(firstLine).toBe(expectedHeaders.join(","));

      // Verify ZERO personal data columns exist in the header
      expect(firstLine).not.toContain("customer");
      expect(firstLine).not.toContain("name");
      expect(firstLine).not.toContain("email");
      expect(firstLine).not.toContain("passport");
      expect(firstLine).not.toContain("phone");
    });
  });
});
