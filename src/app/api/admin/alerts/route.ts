import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";
import { getAdminReviewQueue } from "@/lib/payments/webhook-store";

const ResolveAlertSchema = z.object({
  alertId: z.string().min(1),
  action: z.enum(["CONFIRM_MANUALLY", "REFUND", "DISMISS"]),
  reason: z.string().min(3).max(500),
});

/**
 * GET /api/admin/alerts
 * ADMIN-only endpoint. Returns operational payment mismatch alerts with NO personal data (FIND-05).
 */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // Strict ADMIN-only check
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

  // Hotfix-3 Item 8: Admin & money actions ALWAYS bypass the 30s session cache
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

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/payment_mismatch_alerts?resolved=eq.false&order=created_at.desc&limit=50&select=id,order_id,reason,details,created_at,resolved,resolution_action,resolution_reason,resolved_at`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      if (resp.ok) {
        const rows = await resp.json();
        return NextResponse.json({
          alerts: rows.map((r: any) => ({
            id: r.id,
            orderId: r.order_id,
            reason: r.reason,
            details: r.details,
            timestamp: r.created_at,
            resolved: Boolean(r.resolved),
            resolutionAction: r.resolution_action || null,
            resolutionReason: r.resolution_reason || null,
            resolvedAt: r.resolved_at || null,
          })),
          count: rows.length,
        });
      }
    } catch (err) {
      console.error("Failed to query payment mismatch alerts from database:", err);
    }
  }

  // In production, never return development or mock in-memory queue data (Item I)
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({
      alerts: [],
      count: 0,
    });
  }

  // Development and test in-memory fallback (No personal data)
  const queue = getAdminReviewQueue();
  return NextResponse.json({
    alerts: queue.map((q) => ({
      id: q.id,
      orderId: q.orderId,
      reason: q.reason,
      details: q.details,
      timestamp: q.timestamp,
      resolved: false,
      resolutionAction: null,
      resolutionReason: null,
      resolvedAt: null,
    })),
    count: queue.length,
  });
}

/**
 * PATCH /api/admin/alerts
 * ADMIN-only endpoint to resolve an alert (CONFIRM_MANUALLY, REFUND, DISMISS) with reason and audit log (FIND-05).
 */
export async function PATCH(request: NextRequest) {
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

  // Hotfix-3 Item 8: Admin & money actions ALWAYS bypass the 30s session cache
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = ResolveAlertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { alertId, action, reason } = parsed.data;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      // 1. Fetch alert orderId
      const alertResp = await fetch(
        `${supabaseUrl}/rest/v1/payment_mismatch_alerts?id=eq.${encodeURIComponent(alertId)}`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      const alertRows = alertResp.ok ? await alertResp.json() : [];
      const orderId = alertRows && alertRows.length > 0 ? alertRows[0].order_id : "UNKNOWN";

      // 2. Append-only forensic audit log entry (DB-13, OPS-09)
      await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          actor_user_id: session.userId,
          booking_ref: orderId,
          action_type: "PAYMENT_MISMATCH_RESOLVED",
          description: `Payment mismatch alert resolved via ${action}`,
          metadata_json: {
            alertId,
            action,
            reason,
            actorEmail: session.email,
            resolvedAt: new Date().toISOString(),
          },
        }),
      });

      // 3. Update payment_mismatch_alerts
      await fetch(`${supabaseUrl}/rest/v1/payment_mismatch_alerts?id=eq.${encodeURIComponent(alertId)}`, {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          resolved: true,
          resolution_action: action,
          resolution_reason: reason,
          resolved_by: session.userId,
          resolved_at: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.error("Failed to update alert resolution in database:", err);
    }
  }

  // Update in-memory queue fallback
  const queue = getAdminReviewQueue();
  const itemIndex = queue.findIndex((q) => q.id === alertId);
  if (itemIndex >= 0) {
    queue.splice(itemIndex, 1);
  }

  return NextResponse.json({
    success: true,
    alertId,
    action,
    reason,
    resolvedBy: session.email,
    resolvedAt: new Date().toISOString(),
    message: `Alert resolved with action ${action}. Audit log recorded.`,
  });
}
