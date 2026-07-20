import { prisma } from "@/lib/db/prisma";
import { IDLE_TTL_MS, REMEMBER_ME_TTL_MS, SLIDE_REFRESH_THRESHOLD_MS } from "./constants";

export async function createUserSession(input: {
  userId: string;
  rememberMe: boolean;
  ip?: string | null;
  userAgent?: string | null;
}) {
  const now = new Date();
  const ttl = input.rememberMe ? REMEMBER_ME_TTL_MS : IDLE_TTL_MS;
  return prisma.userSession.create({
    data: {
      userId: input.userId,
      rememberMe: input.rememberMe,
      lastActiveAt: now,
      expiresAt: new Date(now.getTime() + ttl),
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    },
  });
}

/**
 * Validates a session row and slides its expiry forward on activity. Returns { valid: false }
 * for a missing/revoked/expired row rather than throwing — the jwt callback uses this to decide
 * whether to keep or wipe the token's identity, so a normal "session no longer valid" outcome
 * must not look like an unexpected error.
 */
export async function validateAndSlideSession(sessionId: string | undefined | null): Promise<{ valid: boolean }> {
  if (!sessionId) return { valid: false };

  const session = await prisma.userSession.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt) return { valid: false };

  const now = new Date();
  if (session.expiresAt < now) return { valid: false };

  const msSinceSlide = now.getTime() - session.lastActiveAt.getTime();
  if (msSinceSlide > SLIDE_REFRESH_THRESHOLD_MS) {
    const ttl = session.rememberMe ? REMEMBER_ME_TTL_MS : IDLE_TTL_MS;
    await prisma.userSession.update({
      where: { id: sessionId },
      data: { lastActiveAt: now, expiresAt: new Date(now.getTime() + ttl) },
    });
  }

  return { valid: true };
}

export async function revokeSession(sessionId: string | undefined | null): Promise<void> {
  if (!sessionId) return;
  await prisma.userSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  await prisma.userSession.updateMany({
    where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    data: { revokedAt: new Date() },
  });
}
