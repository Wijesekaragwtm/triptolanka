/**
 * Supabase HTTP Authentication Header Builder
 *
 * Supports both:
 * 1. Opaque API Keys:
 *    - Secret key: `sb_secret_...`
 *    - Publishable key: `sb_publishable_...`
 * 2. Legacy JWT Keys:
 *    - Service role JWT key (`eyJ...`)
 *    - Anon JWT key (`eyJ...`)
 *
 * Supabase Documentation & Architectural Reference:
 * - Opaque keys (`sb_secret_...`, `sb_publishable_...`) are NOT JWTs. They MUST be supplied in
 *   the `apikey` header. They must NOT be sent as Bearer tokens in the Authorization header.
 * - Authorization header is sent ONLY when:
 *   a) An explicit user JWT session token is provided (`Authorization: Bearer <userToken>`), OR
 *   b) The key itself is a legacy JWT (`eyJ...`).
 * - Behavior status: NEEDS STAGING RUN (verified via real staging HTTP calls in verify-staging-postgres.mjs).
 */

export interface SupabaseAuthHeadersOptions {
  /** Optional custom user JWT session token (e.g. from end-user bearer authentication) */
  userToken?: string;
  /** Optional extra headers to merge (e.g. Content-Type, Prefer) */
  extraHeaders?: Record<string, string>;
}

function isJwt(token: string): boolean {
  return token.startsWith("eyJ") && token.split(".").length === 3;
}

export function getSupabaseServiceHeaders(
  serviceKey?: string,
  options: SupabaseAuthHeadersOptions = {}
): Record<string, string> {
  const key = serviceKey || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const headers: Record<string, string> = {
    ...options.extraHeaders,
  };

  if (!key) {
    return headers;
  }

  // Always supply the key in the apikey header
  headers["apikey"] = key;

  // Set Authorization header ONLY if a user JWT token is passed OR the key is a legacy JWT
  if (options.userToken) {
    headers["Authorization"] = `Bearer ${options.userToken}`;
  } else if (isJwt(key)) {
    headers["Authorization"] = `Bearer ${key}`;
  }

  return headers;
}

export function getSupabasePublishableHeaders(
  publishableKey?: string,
  options: SupabaseAuthHeadersOptions = {}
): Record<string, string> {
  const key =
    publishableKey ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";

  const headers: Record<string, string> = {
    ...options.extraHeaders,
  };

  if (!key) {
    return headers;
  }

  headers["apikey"] = key;

  if (options.userToken) {
    headers["Authorization"] = `Bearer ${options.userToken}`;
  } else if (isJwt(key)) {
    headers["Authorization"] = `Bearer ${key}`;
  }

  return headers;
}
