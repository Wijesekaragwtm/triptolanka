import { NextRequest, NextResponse } from "next/server";
import {
  getDynamicVehicles,
  getDynamicVehiclesByOwner,
  upsertDynamicVehicle,
} from "@/lib/vehicles/store";
import { DynamicVehicle } from "@/lib/vehicles/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ownerId = searchParams.get("ownerId");
  const minSeats = searchParams.get("minSeats");
  const type = searchParams.get("type");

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

  return NextResponse.json({ success: true, vehicles });
}

export async function POST(req: NextRequest) {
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
