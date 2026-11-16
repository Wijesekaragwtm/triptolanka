import { describe, it, expect } from "vitest";
import { getSupabaseServiceHeaders, getSupabasePublishableHeaders } from "@/lib/supabase/auth-headers";

describe("Supabase Auth Headers Builder (Dual Format Support)", () => {
  describe("getSupabaseServiceHeaders", () => {
    it("handles modern opaque secret key format (sb_secret_...) - sends apikey ONLY, NO Bearer", () => {
      const secretKey = "sb_secret_FAKE_TEST_ONLY_secret_key_12345";
      const headers = getSupabaseServiceHeaders(secretKey);

      expect(headers["apikey"]).toBe(secretKey);
      expect(headers["Authorization"]).toBeUndefined();
    });

    it("handles legacy JWT secret key format (eyJ...)", () => {
      const legacyJwtKey = "eyJFAKE_TEST_ONLY_dummy_jwt.e30.signature";
      const headers = getSupabaseServiceHeaders(legacyJwtKey);

      expect(headers["apikey"]).toBe(legacyJwtKey);
      expect(headers["Authorization"]).toBe(`Bearer ${legacyJwtKey}`);
    });

    it("attaches userToken in Authorization header when provided with opaque secret key", () => {
      const secretKey = "sb_secret_FAKE_TEST_ONLY_secret_key_12345";
      const userToken = "user-session-jwt-token-abc";
      const headers = getSupabaseServiceHeaders(secretKey, { userToken });

      expect(headers["apikey"]).toBe(secretKey);
      expect(headers["Authorization"]).toBe(`Bearer ${userToken}`);
    });

    it("merges extraHeaders without overwriting auth unless intentional", () => {
      const secretKey = "sb_secret_FAKE_TEST_ONLY_secret_key_12345";
      const headers = getSupabaseServiceHeaders(secretKey, {
        extraHeaders: {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
      });

      expect(headers["apikey"]).toBe(secretKey);
      expect(headers["Content-Type"]).toBe("application/json");
      expect(headers["Prefer"]).toBe("return=representation");
    });
  });

  describe("getSupabasePublishableHeaders", () => {
    it("handles modern opaque publishable key format (sb_publishable_...) - sends apikey ONLY, NO Bearer", () => {
      const pubKey = "sb_publishable_FAKE_TEST_ONLY_public_key_999";
      const headers = getSupabasePublishableHeaders(pubKey);

      expect(headers["apikey"]).toBe(pubKey);
      expect(headers["Authorization"]).toBeUndefined();
    });

    it("handles legacy anon key format (eyJ...)", () => {
      const legacyAnonKey = "eyJFAKE_TEST_ONLY_anon.payload.sig";
      const headers = getSupabasePublishableHeaders(legacyAnonKey);

      expect(headers["apikey"]).toBe(legacyAnonKey);
      expect(headers["Authorization"]).toBe(`Bearer ${legacyAnonKey}`);
    });
  });
});
