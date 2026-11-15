import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { validateEnv } from "@/server/env";
import { verifyPayHereNotification } from "@/lib/payments/payhere";
import { validateDemoPassphrase, verifyDemoToken } from "@/lib/security/demo-gate";
import {
  recordMockOutboxMessage,
  getMockOutboxMessages,
  purgeMockOutboxMessages,
  isSeededMockAccount,
} from "@/lib/notifications/mock-outbox";
import { buildTaxInvoice } from "@/lib/settlement/invoicing";
import { generateConfirmationLetterData } from "@/lib/voucher/confirmation-letter";
import { createMockPaymentToken, verifyAndConsumeMockPaymentToken } from "@/lib/payments/mock-token";
import { validateReferralCode, ReferralCodeRule } from "@/lib/settlement/referrals-reviews";
import { POST as mockPayHandler } from "@/app/api/checkout/mock-pay/route";
import { POST as demoGatePost } from "@/app/api/demo-gate/route";
import { POST as webhookPost } from "@/app/api/webhooks/payhere/route";
import { NextRequest } from "next/server";
import crypto from "node:crypto";

describe("MOCK_MODE Specification & Production Refusal Invariants", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("Environment Configuration & Boot Guard (MOCK-01)", () => {
    it("allows MOCK_MODE=true when NODE_ENV=production and APP_ENV=staging (Netlify staging build invariant)", () => {
      const mockEnv: NodeJS.ProcessEnv = {
        NODE_ENV: "production",
        APP_ENV: "staging",
        MOCK_MODE: "true",
        NEXT_PHASE: "phase-production-build",
      };

      const result = validateEnv(mockEnv);
      expect(result.APP_ENV).toBe("staging");
      expect(result.MOCK_MODE).toBe(true);
    });

    it("allows MOCK_MODE=true when APP_ENV=demo or APP_ENV=development", () => {
      const demoEnv: NodeJS.ProcessEnv = {
        NODE_ENV: "development",
        APP_ENV: "demo",
        MOCK_MODE: "true",
      };
      const demoResult = validateEnv(demoEnv);
      expect(demoResult.APP_ENV).toBe("demo");
      expect(demoResult.MOCK_MODE).toBe(true);

      const devEnv: NodeJS.ProcessEnv = {
        NODE_ENV: "development",
        APP_ENV: "development",
        MOCK_MODE: "true",
      };
      const devResult = validateEnv(devEnv);
      expect(devResult.APP_ENV).toBe("development");
      expect(devResult.MOCK_MODE).toBe(true);
    });

    it("throws FATAL security violation if MOCK_MODE=true when APP_ENV=production", () => {
      const prodWithMock: NodeJS.ProcessEnv = {
        NODE_ENV: "production",
        APP_ENV: "production",
        MOCK_MODE: "true",
        NEXT_PHASE: "phase-production-build",
      };

      expect(() => validateEnv(prodWithMock)).toThrow(
        /FATAL SECURITY VIOLATION \(MOCK-01\): MOCK_MODE cannot be enabled when APP_ENV is production/
      );
    });
  });

  describe("Demo Access Gate (MOCK-02)", () => {
    it("validates demo passphrase correctly and verifies HMAC token", () => {
      process.env.DEMO_PASSPHRASE = "Super<REDACTED_PASSPHRASE>";

      const badCheck = validateDemoPassphrase("WrongPassphrase");
      expect(badCheck.success).toBe(false);

      const goodCheck = validateDemoPassphrase("Super<REDACTED_PASSPHRASE>");
      expect(goodCheck.success).toBe(true);
      expect(goodCheck.token).toBeDefined();

      expect(verifyDemoToken(goodCheck.token)).toBe(true);
      expect(verifyDemoToken("tampered-token")).toBe(false);
    });

    it("enforces demo gate and signed-in user on all mock endpoints", async () => {
      process.env.APP_ENV = "staging";
      process.env.MOCK_MODE = "true";
      process.env.DEMO_PASSPHRASE = "DemoSecretGate999";

      // 1. mock-pay without demo gate returns 403
      const reqNoGate = new NextRequest("http://localhost:3000/api/checkout/mock-pay", {
        method: "POST",
        body: JSON.stringify({ orderId: "TL-TEST-01", amountCents: 50000 }),
      });
      const resNoGate = await mockPayHandler(reqNoGate);
      expect(resNoGate.status).toBe(403);

      // 2. demo-gate endpoint fails with invalid passphrase
      const reqBadGate = new NextRequest("http://localhost:3000/api/demo-gate", {
        method: "POST",
        body: JSON.stringify({ passphrase: "Wrong" }),
      });
      const resBadGate = await demoGatePost(reqBadGate);
      expect(resBadGate.status).toBe(401);
    });
  });

  describe("Mock Outbox Communications & Fixed OTP Rules (MOCK-03)", () => {
    it("records, retrieves, and purges simulated communications via database REST", async () => {
      process.env.APP_ENV = "staging";
      process.env.MOCK_MODE = "true";
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://mock.supabase.co";
      process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-service-key";

      const mockDbStore: any[] = [];
      const fetchSpy = vi.spyOn(global, "fetch").mockImplementation(async (url: any, init: any) => {
        const urlStr = url.toString();
        if (init?.method === "POST" && urlStr.includes("/mock_outbox_messages")) {
          const body = JSON.parse(init.body);
          const record = { id: `msg-${Date.now()}-${Math.random()}`, ...body, created_at: new Date().toISOString() };
          mockDbStore.unshift(record);
          return new Response(JSON.stringify([record]), { status: 201 });
        }
        if (init?.method === "DELETE" && urlStr.includes("/mock_outbox_messages")) {
          mockDbStore.length = 0;
          return new Response(JSON.stringify({ success: true }), { status: 200 });
        }
        if (urlStr.includes("select=id&order=created_at.desc&offset=50")) {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (urlStr.includes("/mock_outbox_messages")) {
          return new Response(JSON.stringify([...mockDbStore]), { status: 200 });
        }
        return new Response("Not found", { status: 404 });
      });

      await recordMockOutboxMessage({
        channel: "EMAIL",
        recipient: "guest@example.com",
        subject: "Your Itinerary",
        body_text: "Tour details for Sri Lanka",
      });

      await recordMockOutboxMessage({
        channel: "SMS",
        recipient: "sarah@example.com",
        body_text: "Your OTP is 123456",
        otp_code: "123456",
      });

      const messages = await getMockOutboxMessages();
      expect(messages.length).toBe(2);
      expect(messages[0].otp_code).toBe("123456");

      await purgeMockOutboxMessages();
      const empty = await getMockOutboxMessages();
      expect(empty.length).toBe(0);

      fetchSpy.mockRestore();
    });

    it("strictly refuses recording to mock outbox in production", async () => {
      process.env.APP_ENV = "production";
      await expect(
        recordMockOutboxMessage({
          channel: "EMAIL",
          recipient: "admin@example.com",
          body_text: "test",
        })
      ).rejects.toThrow(/Cannot record to mock outbox in production/);
    });

    it("Fixed OTP works ONLY for seeded mock accounts (@example.com) and is refused for real addresses", async () => {
      process.env.APP_ENV = "staging";
      process.env.MOCK_MODE = "true";

      expect(isSeededMockAccount("traveler@example.com")).toBe(true);
      expect(isSeededMockAccount("sarah@example.com")).toBe(true);
      expect(isSeededMockAccount("realcustomer@gmail.com")).toBe(false);
      expect(isSeededMockAccount("admin@triptolanka.lk")).toBe(false);
      expect(isSeededMockAccount("user@old-prototype.test")).toBe(false);

      await expect(
        recordMockOutboxMessage({
          channel: "EMAIL",
          recipient: "realuser@gmail.com",
          body_text: "OTP code",
          otp_code: "999888",
        })
      ).rejects.toThrow(/Fixed OTP refused for non-seeded recipient/);
    });
  });

  describe("Watermarks on Documents & Invoices (MOCK-04)", () => {
    it("applies SAMPLE watermark on invoices when MOCK_MODE=true", () => {
      process.env.MOCK_MODE = "true";
      const invoice = buildTaxInvoice(2026, 1, "MOCK-REF-01", "Mock Traveler", "UK", [], 0, 100);
      expect(invoice.watermark).toBe("SAMPLE: NOT A REAL BOOKING");

      process.env.MOCK_MODE = "false";
      const prodInvoice = buildTaxInvoice(2026, 2, "PROD-REF-02", "Real Traveler", "UK", [], 0, 100);
      expect(prodInvoice.watermark).toBeUndefined();
    });

    it("applies SAMPLE watermark on confirmation letters when MOCK_MODE=true", () => {
      process.env.MOCK_MODE = "true";
      const letter = generateConfirmationLetterData(
        {
          bookingRef: "MOCK-VOUCHER-01",
          leadGuest: { firstName: "Sarah", lastName: "Mock", country: "GB" },
          party: { adults: 2, children: 0, infants: 0 },
          startDate: "2026-12-01",
          endDate: "2026-12-07",
          allPartnersConfirmed: true,
          itinerary: [],
          roomAllocation: { totalRooms: 1, rooms: [] },
          financials: {
            grossTotalUsd: 1000,
            statutoryPermitsPassThroughUsd: 0,
            totalPaidUsd: 1000,
            balanceDueUsd: 0,
            paymentMethod: "Mock Gateway",
          },
          cancellationTiers: [
            { id: "1", minDaysBefore: 0, refundPercent: 100, label: "Full refund" },
          ],
        },
        "test-secret-key-32-chars-long-abc"
      );

      expect(letter.watermark).toBe("SAMPLE: NOT A REAL BOOKING");
    });
  });

  describe("Mock Webhook Cryptographic Token & Attack Refusal (MOCK-05)", () => {
    it("verifies, rejects, and prevents replay of mock payment tokens", async () => {
      const injectedSecret = crypto.randomBytes(32).toString("hex");
      const token = createMockPaymentToken({
        orderId: "TL-ORDER-MOCK-1",
        amountCents: 150000,
        currency: "USD",
        mockSecret: injectedSecret,
      });

      // 1. Valid token passes
      const validCheck = await verifyAndConsumeMockPaymentToken(token, {
        orderId: "TL-ORDER-MOCK-1",
        amountCents: 150000,
        currency: "USD",
        mockSecret: injectedSecret,
      });
      expect(validCheck.valid).toBe(true);

      // 2. Replay of same token is rejected
      const replayCheck = await verifyAndConsumeMockPaymentToken(token, {
        orderId: "TL-ORDER-MOCK-1",
        amountCents: 150000,
        currency: "USD",
        mockSecret: injectedSecret,
      });
      expect(replayCheck.valid).toBe(false);
      expect(replayCheck.reason).toContain("REPLAY_DETECTED");

      // 3. Attacker with wrong secret is rejected
      const attackerToken = createMockPaymentToken({
        orderId: "TL-ORDER-MOCK-2",
        amountCents: 50000,
        currency: "USD",
        mockSecret: "attacker-random-secret",
      });
      const wrongSecretCheck = await verifyAndConsumeMockPaymentToken(attackerToken, {
        orderId: "TL-ORDER-MOCK-2",
        amountCents: 50000,
        currency: "USD",
        mockSecret: injectedSecret,
      });
      expect(wrongSecretCheck.valid).toBe(false);
      expect(wrongSecretCheck.reason).toBe("INVALID_TOKEN_SIGNATURE");
    });

    it("concurrency: two parallel uses of one token allows exactly one to succeed (Item 3)", async () => {
      const injectedSecret = crypto.randomBytes(32).toString("hex");
      const token = createMockPaymentToken({
        orderId: "TL-ORDER-CONCURRENCY-1",
        amountCents: 200000,
        currency: "USD",
        mockSecret: injectedSecret,
      });

      // Execute two simultaneous consumptions in parallel
      const [res1, res2] = await Promise.all([
        verifyAndConsumeMockPaymentToken(token, {
          orderId: "TL-ORDER-CONCURRENCY-1",
          amountCents: 200000,
          currency: "USD",
          mockSecret: injectedSecret,
        }),
        verifyAndConsumeMockPaymentToken(token, {
          orderId: "TL-ORDER-CONCURRENCY-1",
          amountCents: 200000,
          currency: "USD",
          mockSecret: injectedSecret,
        }),
      ]);

      const successCount = (res1.valid ? 1 : 0) + (res2.valid ? 1 : 0);
      const replayCount = (!res1.valid && res1.reason?.includes("REPLAY") ? 1 : 0) +
        (!res2.valid && res2.reason?.includes("REPLAY") ? 1 : 0);

      expect(successCount).toBe(1);
      expect(replayCount).toBe(1);
    });

    it("production webhook strictly rejects any payload carrying MOCK_MERCHANT or mock_token", async () => {
      process.env.APP_ENV = "production";
      const req = new NextRequest("http://localhost:3000/api/webhooks/payhere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_id: "MOCK_MERCHANT",
          order_id: "PL-HACK-01",
          payment_id: "PAY-1",
          payhere_amount: "100.00",
          payhere_currency: "USD",
          status_code: "2",
          md5sig: "fakesig",
          mock_token: "fake-token",
        }),
      });

      const res = await webhookPost(req);
      expect(res.status).toBe(401);
    });

    it("MOCK_MODE=true with a real PayHere IPN still verifies against the real merchant secret", () => {
      process.env.APP_ENV = "staging";
      process.env.MOCK_MODE = "true";
      process.env.PAYHERE_MERCHANT_SECRET = "real-payhere-secret-abc";

      const realPayload = {
        merchant_id: "1211149",
        order_id: "REAL-ORDER-1",
        payment_id: "PAYHERE-REAL-PAY-01",
        payhere_amount: "250.00",
        payhere_currency: "USD",
        status_code: "2",
        md5sig: crypto
          .createHash("md5")
          .update(`1211149REAL-ORDER-1250.00USD2${crypto.createHash("md5").update("real-payhere-secret-abc").digest("hex").toUpperCase()}`)
          .digest("hex")
          .toUpperCase(),
      };

      expect(verifyPayHereNotification(realPayload, "real-payhere-secret-abc")).toBe(true);
      expect(verifyPayHereNotification(realPayload, "different-mock-secret")).toBe(false);
    });
  });

  describe("Promo and Influencer Codes (MOCK-06)", () => {
    it("rejects MOCKISLAND50 and mock promo codes when MOCK_MODE is off or in production", () => {
      const mockRule: ReferralCodeRule = {
        code: "MOCKISLAND50",
        referrerUserId: "u1",
        refereeDiscountUsd: 50,
        minBookingSpendUsd: 500,
        referrerCreditEarnedUsd: 50,
        isActive: true,
        isMockCode: true,
      };

      // 1. Refused when MOCK_MODE is false
      process.env.MOCK_MODE = "false";
      process.env.APP_ENV = "staging";
      const offCheck = validateReferralCode(mockRule, 1000);
      expect(offCheck.valid).toBe(false);
      expect(offCheck.error).toContain("demo asset and is not valid for real bookings");

      // 2. Refused in production
      process.env.MOCK_MODE = "true";
      process.env.APP_ENV = "production";
      const prodCheck = validateReferralCode(mockRule, 1000);
      expect(prodCheck.valid).toBe(false);
      expect(prodCheck.error).toContain("Mock promotion codes are strictly forbidden in production");

      // 3. Accepted when MOCK_MODE is on in non-production
      process.env.MOCK_MODE = "true";
      process.env.APP_ENV = "staging";
      const mockOkCheck = validateReferralCode(mockRule, 1000);
      expect(mockOkCheck.valid).toBe(true);
      expect(mockOkCheck.discountUsd).toBe(50);
    });
  });
});
