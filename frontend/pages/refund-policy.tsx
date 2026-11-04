import React from "react";
import Head from "next/head";
import Link from "next/link";

export default function RefundPolicyPage() {
  return (
    <>
      <Head>
        <title>Cancellation & Refund Policy · Pearlians Luxury Safaris Sri Lanka</title>
        <meta
          name="description"
          content="Pearlians Cancellation and Refund Policy: Clear terms for itinerary cancellations, date reschedulings, and force majeure events."
        />
      </Head>

      <div
        style={{
          minHeight: "100vh",
          background: "#0B130B",
          color: "#F5F0E8",
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          padding: "48px 20px",
        }}
      >
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div style={{ marginBottom: 32 }}>
            <Link
              href="/"
              style={{
                color: "#D4AF37",
                textDecoration: "none",
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: 1.5,
              }}
            >
              ← RETURN TO PEARLIANS EXPEDITIONS
            </Link>
          </div>

          <div
            style={{
              background: "rgba(5, 12, 5, 0.95)",
              border: "1px solid rgba(212, 175, 55, 0.3)",
              borderRadius: 20,
              padding: "36px 40px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.6)",
            }}
          >
            <div
              style={{
                fontSize: 10.5,
                letterSpacing: 3,
                fontWeight: 800,
                color: "#D4AF37",
                marginBottom: 8,
                textTransform: "uppercase",
              }}
            >
              Concierge Protection
            </div>
            <h1
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: "#F5F0E8",
                marginBottom: 24,
              }}
            >
              Cancellation & Refund Policy
            </h1>

            <div style={{ fontSize: 13, color: "rgba(245,240,232,0.8)", lineHeight: 1.75 }}>
              <p>
                <strong>Last Revised: October 2026</strong>
              </p>
              <p>
                We understand that international luxury travel requires flexibility. Because our expeditions secure exclusive boutique lodges and private safari cruisers well in advance, the following cancellation terms apply:
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                1. Standard Cancellation Schedule
              </h2>
              <ul style={{ paddingLeft: 20 }}>
                <li><strong>30+ Days Prior to Arrival Date:</strong> Full 100% refund of all funds paid, less a 3% payment gateway processing fee.</li>
                <li><strong>15 to 29 Days Prior to Arrival Date:</strong> 70% refund of total tour value. (30% retained for committed boutique hotel blocks).</li>
                <li><strong>7 to 14 Days Prior to Arrival Date:</strong> 50% refund of total tour value.</li>
                <li><strong>Less than 7 Days Prior to Arrival / No-Show:</strong> Non-refundable due to non-recoverable park permits and exclusive vehicle allocations.</li>
              </ul>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                2. Date Rescheduling & Transfer
              </h2>
              <p>
                Guests may reschedule their tour dates once with zero penalty up to 14 days before arrival, subject to seasonal hotel rate variations and inventory availability.
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                3. Force Majeure & Wildlife Closures
              </h2>
              <p>
                In the rare event of national park closures by the Department of Wildlife Conservation or extreme meteorological events, Pearlians will arrange alternative luxury nature sanctuaries or provide a full credit voucher valid for 24 months.
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                4. Initiating a Refund
              </h2>
              <p>
                To request a refund or date change, email <a href="mailto:refunds@pearlians.lk" style={{ color: "#D4AF37" }}>refunds@pearlians.lk</a> with your official booking reference (e.g., <code>PRL-2026-XXXX-XXXX</code>). Refunds are processed back to the original payment method within 5-7 business days.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

