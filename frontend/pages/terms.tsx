import React from "react";
import Head from "next/head";
import Link from "next/link";

export default function TermsPage() {
  return (
    <>
      <Head>
        <title>Terms & Conditions · Pearlians Luxury Safaris Sri Lanka</title>
        <meta
          name="description"
          content="Pearlians Terms of Service: Booking agreements, payment schedules, and wildlife expedition safety guidelines."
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
              Customer Agreement
            </div>
            <h1
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: "#F5F0E8",
                marginBottom: 24,
              }}
            >
              Terms of Service
            </h1>

            <div style={{ fontSize: 13, color: "rgba(245,240,232,0.8)", lineHeight: 1.75 }}>
              <p>
                <strong>Effective Date: October 2026</strong>
              </p>
              <p>
                By reserving an expedition through Pearlians Luxury Safaris (&quot;Pearlians&quot;), you enter into a legally binding agreement governed by the laws of the Democratic Socialist Republic of Sri Lanka and Sri Lanka Tourism Development Authority (SLTDA) standards.
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                1. Booking & Payment Options
              </h2>
              <ul style={{ paddingLeft: 20 }}>
                <li><strong>100% Full Payment Upfront:</strong> Entitles the guest to an immediate 5% early settlement discount on the total itinerary. The reservation is immediately locked and verified.</li>
                <li><strong>30% Advance Deposit:</strong> Guarantees and locks selected hotel suites and private 4x4 safari vehicles. The remaining 70% balance is payable upon arrival at Bandaranaike International Airport (BIA) or during luxury chauffeur handover.</li>
              </ul>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                2. National Park Guidelines & Wildlife Safety
              </h2>
              <p>
                All safaris within Yala, Udawalawe, Wilpattu, and Minneriya are conducted under the strict jurisdiction of the Department of Wildlife Conservation (DWC). Guests must adhere to naturalist guidelines: remain seated inside vehicles during game drives, never feed or provoke wildlife, and observe park opening and curfew hours.
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                3. Vehicle Capacity & Chauffeur Allowance
              </h2>
              <p>
                Each passenger (adult, child, or infant) occupies one dedicated physical seat in our luxury safari cruisers. Where accommodations do not offer free driver quarters, a standard allowance of $15/night is automatically itemized to ensure premium rest and safety standards for our chauffeurs.
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                4. Contact & Inquiries
              </h2>
              <p>
                For questions regarding tour terms, itinerary custom modifications, or corporate charters, please reach out to our Concierge at <a href="mailto:hello@pearlians.lk" style={{ color: "#D4AF37" }}>hello@pearlians.lk</a> or WhatsApp +94 70 177 5656.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

