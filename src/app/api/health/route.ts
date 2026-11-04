import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "pearlians",
      timestamp: new Date().toISOString(),
      mode: process.env.NODE_ENV || "development",
    },
    { status: 200 }
  );
}

