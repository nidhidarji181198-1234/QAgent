import { randomBytes, createHash, timingSafeEqual } from "crypto";

const TOKEN_PREFIX = "qa_ci_";

/**
 * Token format: qa_ci_<projectId>.<randomHex> — the project id is embedded
 * so the webhook can look up the right ExecutionApiKey row in one query
 * instead of scanning every key in the system to find a hash match.
 */
export function generateRawToken(projectId: string): string {
  return `${TOKEN_PREFIX}${projectId}.${randomBytes(24).toString("hex")}`;
}

export function parseProjectIdFromToken(token: string): string | null {
  if (!token.startsWith(TOKEN_PREFIX)) return null;
  const withoutPrefix = token.slice(TOKEN_PREFIX.length);
  const dotIndex = withoutPrefix.lastIndexOf(".");
  if (dotIndex === -1) return null;
  return withoutPrefix.slice(0, dotIndex);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyToken(token: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashToken(token));
  const stored = Buffer.from(storedHash);
  if (candidate.length !== stored.length) return false;
  return timingSafeEqual(candidate, stored);
}
