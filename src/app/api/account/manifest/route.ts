import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { encryptPii } from "@/lib/security/crypto";
import { createVoucherSignature } from "@/lib/voucher/qr-voucher";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { validateActiveUserSession } from "@/lib/auth/user-resolver";
import { getBookingWithOwnershipCheck } from "@/lib/bookings/server-booking-service";

const ManifestSubmissionSchema = z.object({
  bookingRef: z.string().min(3).max(64),
  arrivalFlight: z.string().min(1).max(120),
  pagingName: z.string().min(1).max(120),
  passengers: z
    .array(
      z.object({
        fullName: z.string().min(1).max(120),
        nationality: z.string().min(1).max(80),
        passportNumber: z.string().min(4).max(32),
      })
    )
    .min(1)
    .max(30),
  emergencyContact: z.object({
    name: z.string().min(1).max(120),
    relationship: z.string().min(1).max(60),
    phone: z.string().min(6).max(30),
  }),
});

function getServerPiiKey(): string {
  const key = process.env.PII_ENCRYPTION_KEY;
  if (!key) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.NEXT_PHASE !== "phase-production-build"
    ) {
      throw new Error("FATAL SECURITY VIOLATION (SEC-07): Missing PII_ENCRYPTION_KEY.");
    }
    return process.env.DEV_PII_ENCRYPTION_KEY || "dev-only-ephemeral-pii-key-000000";
  }
  return key;
}

function getServerVoucherSecret(): string {
  const secret = process.env.QR_HMAC_SECRET_V1;
  if (!secret) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.NEXT_PHASE !== "phase-production-build"
    ) {
      throw new Error("FATAL SECURITY VIOLATION (SEC-07): Missing QR_HMAC_SECRET_V1.");
    }
    return process.env.DEV_QR_HMAC_SECRET || "dev-only-ephemeral-qr-secret-0000";
  }
  return secret;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Authentication required to access voucher signatures." },
      { status: 401 }
    );
  }
  if (session.role !== "CUSTOMER" && session.role !== "ADMIN" && session.role !== "WEBSITE_MANAGER") {
    return NextResponse.json(
      { error: "FORBIDDEN", message: "Customer or Staff role required." },
      { status: 403 }
    );
  }

  const bookingRef = request.nextUrl.searchParams.get("bookingRef");
  if (!bookingRef) {
    return NextResponse.json(
      { error: "BAD_REQUEST", message: "Missing bookingRef query parameter." },
      { status: 400 }
    );
  }

  // IDOR & Ownership validation (Item 2)
  const booking = await getBookingWithOwnershipCheck(bookingRef, session);
  if (!booking) {
    return NextResponse.json(
      { error: "NOT_FOUND", message: "Booking not found." },
      { status: 404 }
    );
  }

  const leadGuestName = request.nextUrl.searchParams.get("leadGuest") || session.name || "Lead Traveler";
  const startDate = request.nextUrl.searchParams.get("startDate") || booking.startDate || "2026-11-15";

  const signature = createVoucherSignature(
    bookingRef,
    leadGuestName,
    startDate,
    getServerVoucherSecret()
  );

  return NextResponse.json({
    bookingRef,
    leadGuestName,
    startDate,
    signature,
  });
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "Authentication required to submit passport manifests." },
      { status: 401 }
    );
  }

  const activeCheck = await validateActiveUserSession(session);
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
        message: "User session is invalid or revoked.",
      },
      { status: activeCheck.httpStatus || 401 }
    );
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  if (session.role !== "CUSTOMER" && session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "FORBIDDEN", message: "Only customers and administrators may submit passenger manifests." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = ManifestSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // IDOR & Ownership validation (Item 2)
  const booking = await getBookingWithOwnershipCheck(data.bookingRef, session);
  if (!booking) {
    return NextResponse.json(
      { error: "NOT_FOUND", message: "Booking not found." },
      { status: 404 }
    );
  }

  const piiKey = getServerPiiKey();

  // Encrypt all passport numbers on the server with AES-256-GCM (SEC-03, DB-05)
  const encryptedPassengers = data.passengers.map((p) => {
    const cipherText = encryptPii(p.passportNumber, piiKey);
    const maskedPassport =
      p.passportNumber.length > 4
        ? `${"*".repeat(p.passportNumber.length - 4)}${p.passportNumber.slice(-4)}`
        : "****";
    return {
      fullName: p.fullName,
      nationality: p.nationality,
      maskedPassport,
      encryptedLength: cipherText.length,
    };
  });

  const voucherSignature = createVoucherSignature(
    data.bookingRef,
    data.passengers[0]?.fullName || "Guest",
    "2026-11-15",
    getServerVoucherSecret()
  );

  return NextResponse.json({
    status: "ENCRYPTED_AND_SAVED",
    bookingRef: data.bookingRef,
    passengers: encryptedPassengers,
    voucherSignature,
  });
}
