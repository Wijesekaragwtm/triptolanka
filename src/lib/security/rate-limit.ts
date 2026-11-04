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
