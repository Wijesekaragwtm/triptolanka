import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";
import { resolveRateLimitSubject } from "@/lib/security/client-ip";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";

export interface RealLedgerEntry {
  id: string;
  partnerUserId: string;
  entityType: string;
  entityId: string;
  tourId: string | null;
  type: string;
  usdAmount: number;
  status: string;
  eligibleOn: string;
  createdAt: string;
}

export interface FinanceLedgerResponse {
  entries: RealLedgerEntry[];
  summary: {
    totalSettledUsd: number;
    totalPendingUsd: number;
    totalHeldUsd: number;
    totalEntriesCount: number;
  };
}

/**
 * GET /api/admin/finance/ledger
 * ADMIN-only endpoint (SPEC 1.3, SPEC 6.6).
 * Returns real partner ledger entries from partner_ledger_entries.
 * When no entries exist, returns an empty array with $0.00 totals.
 * Never invents numbers or demo data.
 */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Authentication strictly required." },
      { status: 401 }
    );
  }

  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "FORBIDDEN", message: "Administrator role strictly required." },
      { status: 403 }
    );
  }

  // Admin financial access: step-up bypass session cache (Item 2)
  const activeCheck = await validateActiveUserSession(session, { bypassCache: true });
  if (!activeCheck.valid) {
    if (activeCheck.httpStatus === 503) {
      return NextResponse.json(
        { error: "SERVICE_UNAVAILABLE", message: "Authentication database is temporarily unavailable." },
        { status: 503 }
      );
    }
    const res = NextResponse.json(
      {
        error: activeCheck.httpStatus === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
        message: "Administrator session is revoked or inactive.",
      },
      { status: activeCheck.httpStatus || 401 }
    );
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  if (activeCheck.user?.role !== "ADMIN") {
    return NextResponse.json(
      { error: "FORBIDDEN", message: "Administrator role strictly required." },
      { status: 403 }
    );
  }

  // Rate limiting for admin financial ledger queries
  const rlSubject = resolveRateLimitSubject(request, "admin_finance_ledger", 30, {
    accountIdentifier: session.email,
    conservativeCap: 15,
  });
  const rateLimit = await checkRateLimitAsync(rlSubject.key, rlSubject.limit, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Too many ledger requests." },
      { status: 429 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let entries: RealLedgerEntry[] = [];

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/partner_ledger_entries?select=id,partner_user_id,entity_type,entity_id,tour_id,type,usd_amount,status,eligible_on,created_at&order=created_at.desc&limit=100`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          signal: AbortSignal.timeout(5000),
        }
      );

      if (resp.ok) {
        const rows = (await resp.json()) as Array<{
          id: string;
          partner_user_id: string;
          entity_type: string;
          entity_id: string;
          tour_id: string | null;
          type: string;
          usd_amount: string | number;
          status: string;
          eligible_on: string;
          created_at: string;
        }>;

        entries = rows.map((r) => ({
          id: r.id,
          partnerUserId: r.partner_user_id,
          entityType: r.entity_type,
          entityId: r.entity_id,
          tourId: r.tour_id,
          type: r.type,
          usdAmount: Number(r.usd_amount) || 0,
          status: r.status,
          eligibleOn: r.eligible_on,
          createdAt: r.created_at,
        }));
      }
    } catch (err) {
      console.warn("Failed to query partner_ledger_entries:", err);
    }
  }

  // Compute real financial totals from retrieved database records
  const totalSettledUsd = entries
    .filter((e) => e.status === "PAID" || e.status === "SETTLED")
    .reduce((sum, e) => sum + e.usdAmount, 0);

  const totalPendingUsd = entries
    .filter((e) => e.status === "PENDING" || e.status === "APPROVED")
    .reduce((sum, e) => sum + e.usdAmount, 0);

  const totalHeldUsd = entries
    .filter((e) => e.status === "HELD" || e.status === "DISPUTED")
    .reduce((sum, e) => sum + e.usdAmount, 0);

  const responsePayload: FinanceLedgerResponse = {
    entries,
    summary: {
      totalSettledUsd,
      totalPendingUsd,
      totalHeldUsd,
      totalEntriesCount: entries.length,
    },
  };

  return NextResponse.json(responsePayload, { status: 200 });
}
