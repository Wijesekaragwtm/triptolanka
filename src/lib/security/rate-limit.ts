/**
 * Bounded in-memory sliding-window rate limiter for sensitive endpoints (PERF-01).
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

  // If still at capacity, evict the oldest inserted key (Map preserves insertion order)
  while (memoryStore.size >= MAX_STORE_KEYS) {
    const oldestKey = memoryStore.keys().next().value;
    if (!oldestKey) break;
    memoryStore.delete(oldestKey);
  }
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

export function clearAuthLockout(key: string): void {
  lockoutStore.delete(key);
}

export function resetRateLimitsForTesting(): void {
  memoryStore.clear();
  lockoutStore.clear();
}

