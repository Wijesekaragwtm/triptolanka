import { NextRequest, NextResponse } from "next/server";
import {
  getDynamicVehicles,
  getDynamicVehiclesByOwner,
  upsertDynamicVehicle,
} from "@/lib/vehicles/store";
import { DynamicVehicle } from "@/lib/vehicles/types";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";

/**
 * GET /api/vehicles
 * Public catalog endpoint (Hotfix-3 Item 2):
 * An invalid, expired, deleted-user, or lookup-failed session is treated as a guest,
 * the cookie is cleared where appropriate (invalid/expired/deleted/revoked), and the
 * response is ALWAYS the normal 200 public catalog response (never 401 or 503).
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ownerId = searchParams.get("ownerId");
  const minSeats = searchParams.get("minSeats");
  const type = searchParams.get("type");

  let clearStaleSessionCookie = false;
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (!session) {
      clearStaleSessionCookie = true;
    } else {
      const activeCheck = await validateActiveUserSession(session);
      if (!activeCheck.valid && activeCheck.httpStatus !== 503) {
        // User deleted (401), revoked (401), or blocked (403) -> clear cookie, serve as guest
        clearStaleSessionCookie = true;
      }
      // If activeCheck.httpStatus === 503 (DB lookup failed), treat as guest for this public request without clearing cookie
    }
  }

  let vehicles = ownerId ? getDynamicVehiclesByOwner(ownerId) : getDynamicVehicles();

  if (minSeats) {
    const seats = parseInt(minSeats, 10);
    if (!isNaN(seats)) {
      vehicles = vehicles.filter((v) => v.max_passengers >= seats);
    }
  }

  if (type) {
    vehicles = vehicles.filter((v) => v.vehicle_type === type);
  }

  const res = NextResponse.json({ success: true, vehicles });
  if (clearStaleSessionCookie) {
    res.cookies.delete(SESSION_COOKIE_NAME);
  }
  return res;
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (!session) {
      const unauth = NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Invalid session token." },
        { status: 401 }
      );
      unauth.cookies.delete(SESSION_COOKIE_NAME);
      return unauth;
    }
    const activeCheck = await validateActiveUserSession(session, { bypassCache: true });
    if (!activeCheck.valid) {
      if (activeCheck.httpStatus === 503) {
        return NextResponse.json(
          { success: false, error: "SERVICE_UNAVAILABLE", message: "Authentication database unavailable." },
          { status: 503 }
        );
      }
      const res = NextResponse.json(
        { success: false, error: activeCheck.httpStatus === 403 ? "FORBIDDEN" : "UNAUTHORIZED", message: "Session revoked." },
        { status: activeCheck.httpStatus || 401 }
      );
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    }
    if (
      session.role !== "ADMIN" &&
      session.role !== "WEBSITE_MANAGER" &&
      session.role !== "VEHICLE_OWNER"
    ) {
      return NextResponse.json(
        { success: false, error: "FORBIDDEN", message: "Role not permitted to modify fleet." },
        { status: 403 }
      );
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, error: "UNAUTHORIZED", message: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    if (!body.name || !body.vehicle_type || !body.max_passengers) {
      return NextResponse.json(
        { success: false, error: "Missing required fields (name, vehicle_type, max_passengers)" },
        { status: 400 }
      );
    }

    const vehicle: DynamicVehicle = {
      id: body.id || `veh-${Date.now()}`,
      name: body.name,
      vehicle_type: body.vehicle_type,
      category_label: body.category_label || body.vehicle_type.toUpperCase(),
      max_passengers: parseInt(body.max_passengers, 10),
      max_luggage: parseInt(body.max_luggage || "0", 10),
      max_cabin_bags: parseInt(body.max_cabin_bags || "0", 10),
      plate_number: body.plate_number || "PENDING",
      driver_name: body.driver_name || "Unassigned",
      driver_phone: body.driver_phone || "+94 77 000 0000",
      sltda_license_no: body.sltda_license_no || "",
      insurance_expiry_date: body.insurance_expiry_date || "2027-12-31",
      is_active: body.is_active ?? true,
      owner_user_id: body.owner_user_id || "owner-v1",
      owner_name: body.owner_name || "Partner Fleet",
      features: body.features || ["Air Conditioning"],
      daily_rate_usd: parseFloat(body.daily_rate_usd || "90"),
    };

    const saved = upsertDynamicVehicle(vehicle);
    return NextResponse.json({ success: true, vehicle: saved });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
