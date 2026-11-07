import { describe, it, expect, vi, afterEach } from "vitest";
import { validateActiveUserSession, resetSeededUsersForTesting } from "@/lib/auth/user-resolver";
import { isAdminOrMoneyRoute } from "@/middleware";
import type { SessionPayload } from "@/lib/auth/session";

describe("Session Active-Check Synthetic Latency Benchmark & Cache Bypass Policy (Hotfix-3 Item 8)", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    vi.restoreAllMocks();
    resetSeededUsersForTesting();
  });

  it("measures SYNTHETIC uncached database lookup vs 30-second cache hit latency (real latency must be measured on staging)", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

    const simulatedNetworkRttMs = 15;
    vi.spyOn(global, "fetch").mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, simulatedNetworkRttMs));
      return new Response(
        JSON.stringify([
          {
            id: "usr-bench-001",
            email: "bench@pearlians.com",
            full_name: "Benchmark User",
            role: "ADMIN",
            status: "ACTIVE",
            session_version: 1,
          },
        ]),
        { status: 200 }
      );
    });

    const session: SessionPayload = {
      userId: "usr-bench-001",
      email: "bench@pearlians.com",
      name: "Benchmark User",
      role: "ADMIN",
      status: "ACTIVE",
      sessionVersion: 1,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };

    // 1. Measure 10 uncached DB calls (bypassCache: true, used for all admin & money actions)
    const uncachedIterations = 10;
    const t0Uncached = performance.now();
    for (let i = 0; i < uncachedIterations; i++) {
      const res = await validateActiveUserSession(session, { bypassCache: true });
      expect(res.valid).toBe(true);
      expect(res.source).toBe("DATABASE");
    }
    const totalUncachedMs = performance.now() - t0Uncached;
    const avgUncachedMs = totalUncachedMs / uncachedIterations;

    // 2. Measure 1,000 cached calls (30-second TTL cache hit, used for non-admin/non-money read routes; up to 30s cross-instance revocation delay)
    const cachedIterations = 1000;
    const t0Cached = performance.now();
    for (let i = 0; i < cachedIterations; i++) {
      const res = await validateActiveUserSession(session);
      expect(res.valid).toBe(true);
      expect(res.source).toBe("CACHE");
    }
    const totalCachedMs = performance.now() - t0Cached;
    const avgCachedMs = totalCachedMs / cachedIterations;

    console.log(
      `[SYNTHETIC BENCHMARK RESULT] Uncached DB Lookup (simulated ${simulatedNetworkRttMs}ms RTT, N=${uncachedIterations}): avg=${avgUncachedMs.toFixed(3)}ms | 30s Cache Hit (N=${cachedIterations}): avg=${avgCachedMs.toFixed(5)}ms (NOTE: Synthetic in-process mock; measure real network RTT on staging)`
    );

    expect(avgUncachedMs).toBeGreaterThanOrEqual(10);
    expect(avgCachedMs).toBeLessThan(5);
    expect(avgCachedMs).toBeLessThan(avgUncachedMs / 5);
  });

  it("verifies admin and money routes are marked to bypass the 30s session cache (0s revocation delay)", () => {
    expect(isAdminOrMoneyRoute("/admin")).toBe(true);
    expect(isAdminOrMoneyRoute("/admin/finance")).toBe(true);
    expect(isAdminOrMoneyRoute("/admin/users")).toBe(true);
    expect(isAdminOrMoneyRoute("/api/admin/alerts")).toBe(true);
    expect(isAdminOrMoneyRoute("/api/auth/mfa")).toBe(true);
    expect(isAdminOrMoneyRoute("/api/auth/bootstrap")).toBe(true);
    expect(isAdminOrMoneyRoute("/api/checkout")).toBe(true);
    expect(isAdminOrMoneyRoute("/checkout")).toBe(true);

    // Non-admin / non-money customer read routes use the 30s cache (up to 30s revocation delay)
    expect(isAdminOrMoneyRoute("/account")).toBe(false);
    expect(isAdminOrMoneyRoute("/partner/hotel")).toBe(false);
  });
});
