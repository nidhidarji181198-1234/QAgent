import { createInMemoryRateLimiter } from "./in-memory";

export const loginRateLimiter = createInMemoryRateLimiter({ windowMs: 5 * 60_000, max: 10 });
export const registerRateLimiter = createInMemoryRateLimiter({ windowMs: 60 * 60_000, max: 5 });
export const verifyEmailRateLimiter = createInMemoryRateLimiter({ windowMs: 15 * 60_000, max: 3 });
export const forgotPasswordRateLimiter = createInMemoryRateLimiter({ windowMs: 15 * 60_000, max: 3 });
export const inviteRateLimiter = createInMemoryRateLimiter({ windowMs: 60 * 60_000, max: 20 });

export type { RateLimiter } from "./types";
