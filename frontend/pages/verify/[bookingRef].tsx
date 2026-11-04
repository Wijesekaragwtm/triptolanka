import React, { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";

interface VerificationData {
  valid: boolean;
  bookingRef: string;
  status?: string;
  customerInitials?: string;
  startDate?: string;
  endDate?: string;
  totalPax?: number;
  hotelCount?: number;
  vehicleAssigned?: boolean;
  verifiedAt: string;
  issuer: string;
  message: string;
}

export default function VerifyVoucherPage() {
  const router = useRouter();
  const { bookingRef } = router.query;
  const [data, setData] = useState<VerificationData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!bookingRef || typeof bookingRef !== "string") return;

    fetch(`/api/verify-voucher?ref=${encodeURIComponent(bookingRef)}`)
      .then((res) => res.json())
      .then((json: VerificationData) => {
        setData(json);
        setLoading(false);
      })
      .catch(() => {
        setData({
          valid: false,
          bookingRef: String(bookingRef),
          verifiedAt: new Date().toISOString(),
          issuer: "Pearlians Luxury Safaris Sri Lanka",
          message: "Failed to verify voucher online. Please check internet connection.",
        });
        setLoading(false);
      });
  }, [bookingRef]);

  return (
    <>
      <Head>
        <title>Official Voucher Verification · Pearlians Luxury Safaris</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <main
        style={{
          minHeight: "100vh",
          background: "#0B130B",
          color: "#F5F0E8",
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}
      >
        <div
          style={{
            maxWidth: 620,
            width: "100%",
            background: "rgba(5, 12, 5, 0.95)",
            border: "1px solid rgba(212, 175, 55, 0.35)",
            borderRadius: 20,
            padding: 32,
            boxShadow: "0 20px 60px rgba(0, 0, 0, 0.75)",
          }}
        >
          {/* Header */}
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <div
              style={{
                fontSize: 11,
                letterSpacing: 3,
                fontWeight: 800,
                color: "#D4AF37",
                marginBottom: 6,
                textTransform: "uppercase",
              }}
            >
              Pearlians Luxury Safaris & Expeditions
            </div>
            <h1
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: "#F5F0E8",
                margin: 0,
              }}
            >
              Official Tour Voucher Verification
            </h1>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "40px 0", color: "#D4AF37" }}>
              Verifying voucher credentials with Pearlians reservation registry...
            </div>
          ) : data?.valid ? (
            <div>
              {/* Verification Stamp */}
              <div
                style={{
                  background: "rgba(74, 200, 98, 0.12)",
                  border: "1px solid rgba(74, 200, 98, 0.4)",
                  borderRadius: 14,
                  padding: 16,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  marginBottom: 24,
                }}
              >
                <div style={{ fontSize: 28 }}>🛡️</div>
                <div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 800,
                      color: "#5edf78",
                      letterSpacing: 1,
                    }}
                  >
                    AUTHENTIC & ACTIVE RESERVATION
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(245, 240, 232, 0.75)" }}>
                    {data.issuer}
                  </div>
                </div>
              </div>

              {/* Booking Details Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 14,
                  marginBottom: 20,
                }}
              >
                <div
                  style={{
                    padding: 14,
                    background: "rgba(212, 175, 55, 0.05)",
                    borderRadius: 12,
                    border: "1px solid rgba(212, 175, 55, 0.15)",
                  }}
                >
                  <div style={{ fontSize: 9.5, color: "rgba(245, 240, 232, 0.55)", marginBottom: 4 }}>
                    BOOKING REFERENCE
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "#D4AF37" }}>
                    {data.bookingRef}
                  </div>
                </div>

                <div
                  style={{
                    padding: 14,
                    background: "rgba(212, 175, 55, 0.05)",
                    borderRadius: 12,
                    border: "1px solid rgba(212, 175, 55, 0.15)",
                  }}
                >
                  <div style={{ fontSize: 9.5, color: "rgba(245, 240, 232, 0.55)", marginBottom: 4 }}>
                    RESERVATION STATUS
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#5edf78" }}>
                    {data.status}
                  </div>
                </div>

                <div
                  style={{
                    padding: 14,
                    background: "rgba(212, 175, 55, 0.05)",
                    borderRadius: 12,
                    border: "1px solid rgba(212, 175, 55, 0.15)",
                  }}
                >
                  <div style={{ fontSize: 9.5, color: "rgba(245, 240, 232, 0.55)", marginBottom: 4 }}>
                    TRAVEL DATES
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                    {data.startDate} → {data.endDate}
                  </div>
                </div>

                <div
                  style={{
                    padding: 14,
                    background: "rgba(212, 175, 55, 0.05)",
                    borderRadius: 12,
                    border: "1px solid rgba(212, 175, 55, 0.15)",
                  }}
                >
                  <div style={{ fontSize: 9.5, color: "rgba(245, 240, 232, 0.55)", marginBottom: 4 }}>
                    AUTHENTICATION TIMESTAMP
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(245, 240, 232, 0.85)" }}>
                    {new Date(data.verifiedAt).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Park Authority / Partner Instructions */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  fontSize: 10.5,
                  color: "rgba(245, 240, 232, 0.7)",
                  lineHeight: 1.6,
                  marginBottom: 20,
                }}
              >
                ℹ️ <strong>For National Park Gate Officers & Hotel Concierges:</strong> This digital token confirms full payment receipt and inventory allocation under Pearlians Tour Operator License DWC/2026. Please grant priority entrance and private naturalist boarding.
              </div>

              <div style={{ textAlign: "center" }}>
                <a
                  href="/"
                  style={{
                    display: "inline-block",
                    padding: "10px 24px",
                    borderRadius: 10,
                    background: "linear-gradient(135deg, #E67E22, #D4AF37)",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 11,
                    textDecoration: "none",
                    letterSpacing: 1,
                  }}
                >
                  Return to Pearlians Platform
                </a>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <div style={{ fontSize: 36, marginBottom: 12 }}>⚠️</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#ff7675", marginBottom: 8 }}>
                Voucher Not Found or Invalid
              </div>
              <div style={{ fontSize: 11.5, color: "rgba(245, 240, 232, 0.7)", marginBottom: 20 }}>
                {data?.message || "The requested booking reference could not be verified in the active reservations database."}
              </div>
              <a
                href="/"
                style={{
                  display: "inline-block",
                  padding: "10px 20px",
                  borderRadius: 8,
                  background: "rgba(212, 175, 55, 0.2)",
                  color: "#D4AF37",
                  border: "1px solid #D4AF37",
                  fontSize: 11,
                  textDecoration: "none",
                }}
              >
                Go to Homepage
              </a>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

