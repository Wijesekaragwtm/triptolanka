/**
 * Bounded in-memory sliding-window rate limiter with PostgreSQL RPC synchronization for serverless (PERF-01, SEC-06).
 * Evicts expired keys and caps total keys at MAX_STORE_KEYS to prevent memory exhaustion.
 */

interface RateLimitRecord {
  timestamps: number[];
  lastAccessed: number;
}

const MAX_STORE_KEYS = 1000;
const memoryStore = new Map<string, RateLimitRecord>();

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
}

function pruneRateLimitStore(now: number, maxWindowMs: number): void {
  if (memoryStore.size < MAX_STORE_KEYS) {
    return;
  }

  const cutoff = now - maxWindowMs;
  for (const [k, rec] of memoryStore.entries()) {
    const active = rec.timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      memoryStore.delete(k);
    } else {
      rec.timestamps = active;
    }
  }

  while (memoryStore.size >= MAX_STORE_KEYS) {
    const oldestKey = memoryStore.keys().next().value;
    if (!oldestKey) break;
    memoryStore.delete(oldestKey);
  }
}

import { getClientIp } from "./client-ip";
export { getClientIp };

/**
 * Serverless-safe database-backed rate limit checker (PostgreSQL RPC `check_and_increment_rate_limit`)
 *
 * Implements a 2-stage defense to eliminate database write amplification (Item E):
 * Stage 1: Cheap local in-memory sliding-window pre-check. If local instance already observed
 *          that the key reached or exceeded the limit, returns HTTP 429 in < 0.1ms without hitting Postgres.
 * Stage 2: Centralized PostgreSQL RPC with row-level locks and auto-expiry for distributed consistency.
 */
export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  // Stage 1: Cheap local in-memory pre-check
  const localPreCheck = checkRateLimit(key, limit, windowSeconds);
  if (!localPreCheck.success) {
    return localPreCheck;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(`${supabaseUrl}/rest/v1/rpc/check_and_increment_rate_limit`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_key: key,
          p_max_requests: limit,
          p_window_seconds: windowSeconds,
        }),
      });

      if (!resp.ok) {
        if (process.env.NODE_ENV === "production") {
          console.error(`Rate limit RPC returned HTTP ${resp.status} in production; failing closed.`);
          return {
            success: false,
            limit,
            remaining: 0,
            resetSeconds: windowSeconds,
          };
        }
      } else {
        const data = await resp.json();
        const allowed = Boolean(data.allowed);
        const remaining = Number(data.remaining) || 0;
        const resetSeconds = Number(data.reset_seconds) || windowSeconds;

        if (!allowed) {
          // Sync local memory so subsequent requests in this window fail fast
          const now = Date.now();
          const rec = memoryStore.get(key) || { timestamps: [], lastAccessed: now };
          while (rec.timestamps.length < limit) {
            rec.timestamps.push(now);
          }
          memoryStore.set(key, rec);
        }

        return {
          success: allowed,
          limit,
          remaining,
          resetSeconds,
        };
      }
    } catch (err) {
      console.error("Database rate limit RPC error:", err);
      if (process.env.NODE_ENV === "production") {
        return {
          success: false,
          limit,
          remaining: 0,
          resetSeconds: windowSeconds,
        };
      }
    }
  } else if (process.env.NODE_ENV === "production") {
    console.error("Database rate limit RPC unconfigured in production; failing closed.");
    return {
      success: false,
      limit,
      remaining: 0,
      resetSeconds: windowSeconds,
    };
  }

  // Fallback to local memory limiter result strictly in non-production environments
  return localPreCheck;
}

export async function cleanupExpiredRateLimitsAsync(): Promise<{ deletedCount: number; ok: boolean }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(`${supabaseUrl}/rest/v1/rpc/cleanup_expired_rate_limits`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      if (resp.ok) {
        const deleted = await resp.json();
        return { deletedCount: Number(deleted) || 0, ok: true };
      }
    } catch (err) {
      console.error("Rate limit cleanup RPC error:", err);
    }
  }

  // Prune expired records in local memory store
  const now = Date.now();
  let deletedCount = 0;
  for (const [k, rec] of memoryStore.entries()) {
    const active = rec.timestamps.filter((ts) => ts > now - 3600_000);
    if (active.length === 0) {
      memoryStore.delete(k);
      deletedCount++;
    }
  }
  return { deletedCount, ok: true };
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const cutoff = now - windowMs;

  let record = memoryStore.get(key);
  if (!record) {
    pruneRateLimitStore(now, Math.max(windowMs, 3600_000));
    record = { timestamps: [], lastAccessed: now };
    memoryStore.set(key, record);
  } else {
    record.lastAccessed = now;
  }

  // Filter timestamps within current window
  record.timestamps = record.timestamps.filter((ts) => ts > cutoff);

  if (record.timestamps.length >= limit) {
    const oldestTimestamp = record.timestamps[0];
    const resetSeconds = Math.ceil((oldestTimestamp + windowMs - now) / 1000);
    return {
      success: false,
      limit,
      remaining: 0,
      resetSeconds: Math.max(1, resetSeconds),
    };
  }

  record.timestamps.push(now);
  return {
    success: true,
    limit,
    remaining: limit - record.timestamps.length,
    resetSeconds: windowSeconds,
  };
}

interface LockoutRecord {
  failedAttempts: number;
  lockedUntil: number;
}

const lockoutStore = new Map<string, LockoutRecord>();
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export async function checkAuthLockoutAsync(key: string): Promise<{ locked: boolean; resetSeconds: number }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/auth_lockouts?identifier=eq.${encodeURIComponent(key)}&select=failed_attempts,locked_until`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      if (resp.ok) {
        const rows = await resp.json();
        if (Array.isArray(rows) && rows.length > 0) {
          const rec = rows[0];
          if (rec.locked_until) {
            const lockedUntilMs = new Date(rec.locked_until).getTime();
            const now = Date.now();
            if (now < lockedUntilMs) {
              const remaining = Math.ceil((lockedUntilMs - now) / 1000);
              return { locked: true, resetSeconds: remaining };
            }
          }
        }
      }
    } catch (err) {
      console.error("Database auth lockout check error:", err);
    }
  }

  return checkAuthLockout(key);
}

export function checkAuthLockout(key: string): { locked: boolean; resetSeconds: number } {
  const now = Date.now();
  const record = lockoutStore.get(key);
  if (!record) {
    return { locked: false, resetSeconds: 0 };
  }

  if (now < record.lockedUntil) {
    const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000);
    return { locked: true, resetSeconds: remainingSeconds };
  }

  // Lockout expired
  if (record.lockedUntil > 0 && now >= record.lockedUntil) {
    lockoutStore.delete(key);
  }

  return { locked: false, resetSeconds: 0 };
}

export async function recordFailedAuthAttemptAsync(key: string): Promise<{ locked: boolean; attempts: number; resetSeconds: number }> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      const getResp = await fetch(
        `${supabaseUrl}/rest/v1/auth_lockouts?identifier=eq.${encodeURIComponent(key)}`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      if (getResp.ok) {
        const rows = await getResp.json();
        const prev = rows && rows.length > 0 ? rows[0] : null;
        const attempts = (prev ? prev.failed_attempts : 0) + 1;
        const isLocked = attempts >= MAX_FAILED_ATTEMPTS;
        const lockedUntil = isLocked ? new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString() : null;

        await fetch(`${supabaseUrl}/rest/v1/auth_lockouts`, {
          method: "POST",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates",
          },
          body: JSON.stringify({
            identifier: key,
            failed_attempts: attempts,
            locked_until: lockedUntil,
            updated_at: new Date().toISOString(),
          }),
        });

        return {
          locked: isLocked,
          attempts,
          resetSeconds: isLocked ? Math.ceil(LOCKOUT_DURATION_MS / 1000) : 0,
        };
      }
    } catch (err) {
      console.error("Database failed auth record error:", err);
    }
  }

  return recordFailedAuthAttempt(key);
}

export function recordFailedAuthAttempt(key: string): { locked: boolean; attempts: number; resetSeconds: number } {
  const now = Date.now();
  let record = lockoutStore.get(key);

  if (!record) {
    record = { failedAttempts: 1, lockedUntil: 0 };
    lockoutStore.set(key, record);
    return { locked: false, attempts: 1, resetSeconds: 0 };
  }

  record.failedAttempts += 1;
  if (record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_DURATION_MS;
    const resetSeconds = Math.ceil(LOCKOUT_DURATION_MS / 1000);
    return { locked: true, attempts: record.failedAttempts, resetSeconds };
  }

  return { locked: false, attempts: record.failedAttempts, resetSeconds: 0 };
}

export async function clearAuthLockoutAsync(key: string): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceKey) {
    try {
      await fetch(
        `${supabaseUrl}/rest/v1/auth_lockouts?identifier=eq.${encodeURIComponent(key)}`,
        {
          method: "DELETE",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
    } catch (err) {
      console.error("Database clear lockout error:", err);
    }
  }

  clearAuthLockout(key);
}

export function clearAuthLockout(key: string): void {
  lockoutStore.delete(key);
}

export function resetRateLimitsForTesting(): void {
  memoryStore.clear();
  lockoutStore.clear();
}
