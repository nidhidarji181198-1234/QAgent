export interface RateLimiter {
  check(key: string): Promise<{ allowed: boolean; retryAfterMs?: number }>;
}
