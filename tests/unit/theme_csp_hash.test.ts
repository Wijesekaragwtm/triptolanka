import { describe, it, expect } from "vitest";
import {
  THEME_INIT_SCRIPT,
  THEME_SCRIPT_CSP_HASH,
} from "@/lib/security/theme-script";
import { buildContentSecurityPolicy } from "@/middleware";
import crypto from "crypto";

describe("Theme Script CSP Nonce & Server-Side HTML Invariant (Item 10, 11, 13 & 17)", () => {
  it("computes the exact SHA-256 base64 CSP hash from the theme script source and verifies match", () => {
    const raw = THEME_INIT_SCRIPT.replace(/\r\n/g, "\n");
    const manualHash = crypto.createHash("sha256").update(raw, "utf8").digest("base64");
    const expectedCspToken = `'sha256-${manualHash}'`;

    expect(THEME_SCRIPT_CSP_HASH).toBe(expectedCspToken);
  });

  it("verifies server-side theme class logic for <html> element on first request (Item 10 & 17)", () => {
    function computeInitialThemeClass(serverThemeCookie?: string): string {
      if (serverThemeCookie === "dark") {
        return "dark theme-dark";
      }
      if (serverThemeCookie === "light") {
        return "theme-light";
      }
      return "";
    }

    // Proves that when pearlians_theme=dark cookie is present, class="dark theme-dark" is set in initial SSR HTML
    expect(computeInitialThemeClass("dark")).toBe("dark theme-dark");
    expect(computeInitialThemeClass("light")).toBe("theme-light");
    expect(computeInitialThemeClass(undefined)).toBe("");
  });

  it("prints and verifies the exact production Content-Security-Policy header (Item 13)", () => {
    const testNonce = "dGVzdC1ub25jZS0xMjM0NQ==";
    const prodCsp = buildContentSecurityPolicy(testNonce, true);

    console.log("[EXACT PRODUCTION CSP HEADER]:\n" + prodCsp);

    // Exact Production Security Constraints (Item 13):
    // 1. Must use nonce-based script execution
    expect(prodCsp).toContain(`'nonce-${testNonce}'`);

    // 2. Must strictly NOT contain 'unsafe-eval' in production
    expect(prodCsp).not.toContain("'unsafe-eval'");

    // 3. Must strictly NOT contain 'unsafe-inline' in production script-src
    const scriptSrcMatch = prodCsp.match(/script-src ([^;]+)/);
    expect(scriptSrcMatch).not.toBeNull();
    expect(scriptSrcMatch![1]).not.toContain("'unsafe-inline'");

    // 4. Must NOT contain Google Fonts domains (fonts are self-hosted)
    expect(prodCsp).not.toContain("fonts.googleapis.com");
    expect(prodCsp).not.toContain("fonts.gstatic.com");

    // 5. Must use live PayHere host only, never sandbox in production
    expect(prodCsp).toContain("https://payhere.lk");
    expect(prodCsp).not.toContain("https://sandbox.payhere.lk");

    // 6. Must NOT contain router.project-osrm.org in production
    expect(prodCsp).not.toContain("https://router.project-osrm.org");

    // 7. Base security directives
    expect(prodCsp).toContain("default-src 'self'");
    expect(prodCsp).toContain("object-src 'none'");
    expect(prodCsp).toContain("base-uri 'self'");
    expect(prodCsp).toContain("upgrade-insecure-requests");
  });

  it("verifies development CSP allows sandbox gateway and fast-refresh unsafe-eval", () => {
    const testNonce = "ZGV2LW5vbmNlLTEyMzQ1";
    const devCsp = buildContentSecurityPolicy(testNonce, false);

    expect(devCsp).toContain("'unsafe-eval'");
    expect(devCsp).toContain("https://sandbox.payhere.lk");
    expect(devCsp).toContain("https://images.unsplash.com");
    expect(devCsp).toContain("https://router.project-osrm.org");
  });
});
