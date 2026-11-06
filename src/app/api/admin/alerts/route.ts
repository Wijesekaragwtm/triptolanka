import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { getAdminReviewQueue } from "@/lib/payments/webhook-store";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session || (session.role !== "ADMIN" && session.role !== "WEBSITE_MANAGER")) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Administrative session required." },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/payment_mismatch_alerts?resolved=eq.false&order=created_at.desc&limit=50`,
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
            resolved: r.resolved,
          })),
          count: rows.length,
        });
      }
    } catch (err) {
      console.error("Failed to query payment mismatch alerts from database:", err);
    }
  }

  // Development and test in-memory fallback
  const queue = getAdminReviewQueue();
  return NextResponse.json({
    alerts: queue,
    count: queue.length,
  });
}
