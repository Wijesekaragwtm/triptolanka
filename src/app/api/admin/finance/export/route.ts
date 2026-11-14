import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";
import { resolveRateLimitSubject } from "@/lib/security/client-ip";
import { checkRateLimitAsync } from "@/lib/security/rate-limit";

/**
 * GET /api/admin/finance/export
 * ADMIN-only endpoint (Item 2).
 * Exports the partner ledger in standard CSV format.
 *
 * Security Requirements (Item 2):
 * - ADMIN-only verified on the server.
 * - Step-up check (bypassCache: true) against the user resolver.
 * - Rate limited per actor/IP (conservative cap of 10 exports per minute).
 * - Audit logged to audit_logs (who, when, filter parameters, exported row count).
 * - Zero personal data: outputs database IDs, partner entity type, type, amount, status, dates.
 *   No customer names, no email addresses, no passport numbers, no phone numbers.
 * - Plain CSV download without misleading cryptographic signing claims.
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

  // Step-up check: admin financial export always bypasses session cache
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

  // Strict rate limit: maximum 10 CSV exports per minute per administrator
  const rlSubject = resolveRateLimitSubject(request, "admin_finance_export", 10, {
    accountIdentifier: session.email,
    conservativeCap: 10,
  });
  const rateLimit = await checkRateLimitAsync(rlSubject.key, rlSubject.limit, 60);
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "RATE_LIMIT_EXCEEDED", message: "Rate limit exceeded for financial CSV exports." },
      { status: 429 }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const filterType = searchParams.get("type") || "ALL";

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  interface ExportRow {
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
  }

  let rows: ExportRow[] = [];

  if (supabaseUrl && serviceKey) {
    try {
      let queryUrl = `${supabaseUrl}/rest/v1/partner_ledger_entries?select=id,partner_user_id,entity_type,entity_id,tour_id,type,usd_amount,status,eligible_on,created_at&order=created_at.desc`;
      if (filterType !== "ALL") {
        queryUrl += `&entity_type=eq.${encodeURIComponent(filterType)}`;
      }

      const resp = await fetch(queryUrl, {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(8000),
      });

      if (resp.ok) {
        rows = (await resp.json()) as ExportRow[];
      }
    } catch (err) {
      console.warn("Failed to fetch partner_ledger_entries for CSV export:", err);
    }
  }

  // Write immutable audit log entry (SEC-05, DB-13)
  if (supabaseUrl && serviceKey) {
    try {
      await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          actor_user_id: session.userId,
          action_type: "FINANCE_LEDGER_CSV_EXPORT",
          description: `Admin exported financial ledger CSV (${rows.length} rows, filter=${filterType})`,
          metadata_json: {
            actorEmail: session.email,
            filterType,
            rowCount: rows.length,
            exportedAt: new Date().toISOString(),
          },
        }),
      });
    } catch (auditErr) {
      console.warn("Failed to write audit_log for finance export:", auditErr);
    }
  }

  // Generate plain, non-PII CSV content
  const headers = [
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

  const csvLines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.id,
        r.partner_user_id,
        r.entity_type,
        r.entity_id,
        r.tour_id || "",
        r.type,
        Number(r.usd_amount).toFixed(2),
        r.status,
        r.eligible_on,
        r.created_at,
      ].join(",")
    ),
  ];

  const csvContent = csvLines.join("\r\n");

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="triptolanka_partner_ledger_${Date.now()}.csv"`,
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
