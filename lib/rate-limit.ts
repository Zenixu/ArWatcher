type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

/**
 * Evaluates an in-memory fixed-window rate limit for a given actor key.
 *
 * @param key Unique bucket identifier (e.g., `login:127.0.0.1` or `chat:userId`).
 * @param limit Maximum allowed requests inside the window.
 * @param windowMs Window duration in milliseconds.
 * @returns Allowance decision and retry-after seconds when blocked.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Clears all rate-limit buckets. Intended solely for deterministic unit/integration tests.
 */
export function resetRateLimits(): void {
  buckets.clear();
}
