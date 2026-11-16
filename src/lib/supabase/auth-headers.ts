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
 *   the `apikey` header.
 * - For legacy JWTs, PostgREST / GoTrue accept `Authorization: Bearer <jwt>`.
 * - For maximum compatibility across PostgREST, Auth Admin, and RPC endpoints:
 *   When a key is provided:
 *     - If it starts with `sb_secret_` or `sb_publishable_`:
 *       - Always set `apikey: <key>`.
 *       - If an explicit user JWT token is passed, set `Authorization: Bearer <userJwt>`.
 *       - If no user JWT token is passed, set `Authorization: Bearer <key>` (PostgREST proxy layer compatibility).
 *     - If it is a legacy key (`eyJ...` or arbitrary string):
 *       - Set `apikey: <key>` AND `Authorization: Bearer <key>`.
 */

export interface SupabaseAuthHeadersOptions {
  /** Optional custom user JWT session token (e.g. from end-user bearer authentication) */
  userToken?: string;
  /** Optional extra headers to merge (e.g. Content-Type, Prefer) */
  extraHeaders?: Record<string, string>;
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

  // Set Authorization header
  if (options.userToken) {
    headers["Authorization"] = `Bearer ${options.userToken}`;
  } else {
    // Both opaque sb_secret_ and legacy JWT keys function seamlessly when mirrored as Bearer
    // for PostgREST role resolution, while apikey satisfies the modern gateway authentication.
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
  } else {
    headers["Authorization"] = `Bearer ${key}`;
  }

  return headers;
}
