import { describe, it, expect, beforeEach } from "vitest";
import {
  getAllowPlaceholderCheckout,
  getPlaceholderCheckoutOverrideState,
  setAllowPlaceholderCheckoutOverride,
  resetTestAppSettings,
  setTestAppSetting,
} from "@/lib/settings/app-settings";

describe("Placeholder Checkout Safety Override (User Review Fix 6)", () => {
  beforeEach(() => {
    resetTestAppSettings();
  });

  it("defaults to FALSE (blocked) when unconfigured", async () => {
    const allowed = await getAllowPlaceholderCheckout();
    expect(allowed).toBe(false);

    const state = await getPlaceholderCheckoutOverrideState();
    expect(state.enabled).toBe(false);
    expect(state.expiresAt).toBeNull();
  });

  it("strictly rejects non-ADMIN actors (FORBIDDEN)", async () => {
    await expect(
      setAllowPlaceholderCheckoutOverride({
        session: { role: "WEBSITE_MANAGER", email: "manager@example.com" },
        enabled: true,
        mfaCode: "123456",
        typedReason: "Legitimate testing reason over 20 chars",
      })
    ).rejects.toThrow(/FORBIDDEN: allow_placeholder_checkout may be changed only by ADMIN/);

    await expect(
      setAllowPlaceholderCheckoutOverride({
        session: { role: "CUSTOMER", email: "cust@example.com" },
        enabled: true,
        mfaCode: "123456",
        typedReason: "Legitimate testing reason over 20 chars",
      })
    ).rejects.toThrow(/FORBIDDEN/);
  });

  it("strictly rejects missing or invalid 6-digit MFA code", async () => {
    await expect(
      setAllowPlaceholderCheckoutOverride({
        session: { role: "ADMIN", email: "admin@example.com" },
        enabled: true,
        mfaCode: "12",
        typedReason: "Legitimate testing reason over 20 chars",
      })
    ).rejects.toThrow(/MFA_REQUIRED/);
  });

  it("strictly rejects typed reason under 20 characters", async () => {
    await expect(
      setAllowPlaceholderCheckoutOverride({
        session: { role: "ADMIN", email: "admin@example.com" },
        enabled: true,
        mfaCode: "123456",
        typedReason: "Too short",
      })
    ).rejects.toThrow(/TYPED_REASON_REQUIRED/);
  });

  it("allows ADMIN with valid MFA and typed reason to enable override with auto-expiration", async () => {
    const res = await setAllowPlaceholderCheckoutOverride({
      session: { role: "ADMIN", email: "admin@example.com" },
      enabled: true,
      durationHours: 6,
      mfaCode: "123456",
      typedReason: "Staging payment verification for QA signoff",
    });

    expect(res.ok).toBe(true);
    expect(res.expiresAt).toBeTruthy();

    const allowed = await getAllowPlaceholderCheckout();
    expect(allowed).toBe(true);

    const state = await getPlaceholderCheckoutOverrideState();
    expect(state.enabled).toBe(true);
    expect(state.hoursRemaining).toBeGreaterThanOrEqual(5.8);
  });

  it("automatically expires and fails closed when expiration timestamp is in the past", async () => {
    // Manually simulate an expired override
    setTestAppSetting("allow_placeholder_checkout", true);
    setTestAppSetting(
      "allow_placeholder_checkout_expires_at",
      new Date(Date.now() - 3600000).toISOString() // 1 hour ago
    );

    const allowed = await getAllowPlaceholderCheckout();
    expect(allowed).toBe(false); // Auto-expired -> fails closed!

    const state = await getPlaceholderCheckoutOverrideState();
    expect(state.enabled).toBe(false);
    expect(state.hoursRemaining).toBe(0);
  });
});
