import React from "react";
import Head from "next/head";
import Link from "next/link";

export default function PrivacyPolicyPage() {
  return (
    <>
      <Head>
        <title>Privacy Policy · Pearlians Luxury Safaris Sri Lanka</title>
        <meta
          name="description"
          content="Pearlians Privacy Policy: How we protect your identity, travel logistics, and payment data in compliance with international privacy standards."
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
              Legal & Data Protection
            </div>
            <h1
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: "#F5F0E8",
                marginBottom: 24,
              }}
            >
              Privacy Policy
            </h1>

            <div style={{ fontSize: 13, color: "rgba(245,240,232,0.8)", lineHeight: 1.75 }}>
              <p>
                <strong>Last Updated: October 2026</strong>
              </p>
              <p>
                At Pearlians Luxury Safaris (&quot;Pearlians&quot;, &quot;we&quot;, &quot;our&quot;), protecting the confidentiality and security of our international travelers&apos; personal information is a founding pillar of our concierge service.
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                1. Information We Collect
              </h2>
              <p>
                To provide tailored safari logistics, national park permits, and boutique hotel reservations, we collect:
              </p>
              <ul style={{ paddingLeft: 20 }}>
                <li><strong>Identity & Travel Credentials:</strong> Full name, passport/national identity number, nationality, and dietary preferences. These are required by the Department of Wildlife Conservation (DWC) for park entry permits.</li>
                <li><strong>Flight & Logistics Data:</strong> Flight numbers, arrival/departure schedules, and airport transfer locations for chauffeur coordination.</li>
                <li><strong>Emergency Contacts:</strong> Next-of-kin contact details for wilderness expedition safety.</li>
              </ul>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                2. Zero Raw Payment Card Storage
              </h2>
              <p>
                Pearlians does not process, capture, or store your credit card Primary Account Number (PAN) or security code (CVV). All transactions are encrypted and processed directly by our PCI-DSS Level 1 certified gateways: Stripe International and PayHere Sri Lanka (Central Bank of Sri Lanka approved).
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                3. Partner Data Isolation & Access Limits
              </h2>
              <p>
                Partner hotels and naturalist vehicle chauffeurs receive only non-sensitive operational manifests (guest count, arrival times, dietary restrictions). Sensitive passport numbers and payment details are strictly restricted and masked on partner manifests.
              </p>

              <h2 style={{ color: "#D4AF37", fontSize: 18, marginTop: 28, marginBottom: 12 }}>
                4. Data Retention & Deletion Rights
              </h2>
              <p>
                You retain full rights under GDPR and international privacy regulations to request an export or permanent erasure of your personal data upon completion of your tour. Contact our Data Protection Officer at <a href="mailto:privacy@pearlians.lk" style={{ color: "#D4AF37" }}>privacy@pearlians.lk</a>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

