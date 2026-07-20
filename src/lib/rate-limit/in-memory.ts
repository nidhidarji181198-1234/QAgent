import type { RateLimiter } from "./types";

interface Window {
  count: number;
  windowStart: number;
}

/**
 * Fixed-window in-memory limiter. Per-process state only — fine for a single dev/small
 * deployment, but won't coordinate across multiple server instances. Swap in a Redis-backed
 * RateLimiter later without touching any call site.
 */
export function createInMemoryRateLimiter(options: { windowMs: number; max: number }): RateLimiter {
  const windows = new Map<string, Window>();

  return {
    async check(key: string) {
      const now = Date.now();
      const existing = windows.get(key);

      if (!existing || now - existing.windowStart >= options.windowMs) {
        windows.set(key, { count: 1, windowStart: now });
        return { allowed: true };
      }

      if (existing.count >= options.max) {
        return { allowed: false, retryAfterMs: options.windowMs - (now - existing.windowStart) };
      }

      existing.count += 1;
      return { allowed: true };
    },
  };
}
