import { describe, it, expect } from "vitest";
import { sanitizeReturnUrl } from "@/lib/security/url";

describe("URL Sanitization & Open-Redirect Defense (SEC-01, Item D)", () => {
  it("allows legitimate same-origin relative paths", () => {
    expect(sanitizeReturnUrl("/admin/finance")).toBe("/admin/finance");
    expect(sanitizeReturnUrl("/account/tours/PL-2026-8812")).toBe("/account/tours/PL-2026-8812");
    expect(sanitizeReturnUrl("/partner/hotel?tab=rates")).toBe("/partner/hotel?tab=rates");
    expect(sanitizeReturnUrl("/packages#heritage")).toBe("/packages#heritage");
    expect(sanitizeReturnUrl("/admin/statistics?range=30d&format=json")).toBe(
      "/admin/statistics?range=30d&format=json"
    );
  });

  it("falls back to default fallback when passed empty or non-string inputs", () => {
    expect(sanitizeReturnUrl(null)).toBe("/account");
    expect(sanitizeReturnUrl(undefined)).toBe("/account");
    expect(sanitizeReturnUrl("")).toBe("/account");
    expect(sanitizeReturnUrl("   ")).toBe("/account");
    expect(sanitizeReturnUrl(12345 as unknown as string)).toBe("/account");
    expect(sanitizeReturnUrl({} as unknown as string, "/custom-fallback")).toBe("/custom-fallback");
  });

  it("blocks scheme-relative open redirect payloads (//evil.com)", () => {
    expect(sanitizeReturnUrl("//evil.com")).toBe("/account");
    expect(sanitizeReturnUrl("///evil.com")).toBe("/account");
    expect(sanitizeReturnUrl("//attacker.org/steal-session")).toBe("/account");
  });

  it("blocks explicit absolute URLs with external protocols (http, https)", () => {
    expect(sanitizeReturnUrl("https://evil.com")).toBe("/account");
    expect(sanitizeReturnUrl("http://phishing.example.com/login")).toBe("/account");
    expect(sanitizeReturnUrl("https://triptolanka.lk.attacker.com")).toBe("/account");
  });

  it("blocks dangerous pseudo-schemes (javascript:, data:, vbscript:)", () => {
    expect(sanitizeReturnUrl("javascript:alert(1)")).toBe("/account");
    expect(sanitizeReturnUrl("javascript:document.location='http://evil.com'")).toBe("/account");
    expect(sanitizeReturnUrl("data:text/html,<script>alert(1)</script>")).toBe("/account");
    expect(sanitizeReturnUrl("vbscript:msgbox(1)")).toBe("/account");
  });

  it("blocks backslash attacks and mixed slashes (/\\evil.com, \\\\evil.com)", () => {
    expect(sanitizeReturnUrl("/\\evil.com")).toBe("/account");
    expect(sanitizeReturnUrl("\\\\evil.com")).toBe("/account");
    expect(sanitizeReturnUrl("/admin\\finance")).toBe("/account");
  });

  it("blocks URL-encoded bypasses (%2f%2f, %5c, %252f)", () => {
    expect(sanitizeReturnUrl("/%2fevil.com")).toBe("/account");
    expect(sanitizeReturnUrl("/%5cevil.com")).toBe("/account");
    expect(sanitizeReturnUrl("/admin%2ffinance")).toBe("/account");
    expect(sanitizeReturnUrl("%2f%2fevil.com")).toBe("/account");
  });

  it("blocks control characters, CRLF injection, and null bytes", () => {
    expect(sanitizeReturnUrl("/account\r\nLocation: http://evil.com")).toBe("/account");
    expect(sanitizeReturnUrl("/admin\0/secret")).toBe("/account");
    expect(sanitizeReturnUrl("/plan\t")).toBe("/account");
    expect(sanitizeReturnUrl("/plan\n/evil")).toBe("/account");
  });

  it("blocks unencoded whitespace or angle brackets / injection chars", () => {
    expect(sanitizeReturnUrl("/admin <script>")).toBe("/account");
    expect(sanitizeReturnUrl('/admin" onclick="alert(1)"')).toBe("/account");
  });
});
