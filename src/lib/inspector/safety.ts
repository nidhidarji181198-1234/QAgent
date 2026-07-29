/**
 * Guardrails for autonomous interactive crawling — kept isolated and small so the denylist is
 * easy to audit and extend. Nothing here is optional/configurable by design: interactive mode
 * can perform real actions in a live app, so these checks always apply.
 */

const DESTRUCTIVE_KEYWORDS = [
  "delete",
  "deletion",
  "remove",
  "removal",
  "cancel",
  "unsubscribe",
  "unsubscription",
  "revoke",
  "revocation",
  "disconnect",
  "deactivate",
  "deactivation",
  "destroy",
  "destruction",
  "terminate",
  "termination",
  "drop",
  "clear all",
  "reset",
  "archive",
  "archival",
  "ban",
  "suspend",
  "suspension",
  "purge",
  "sign out",
  "log out",
  "logout",
];

export function isDestructiveLabel(label: string | null | undefined): boolean {
  if (!label) return false;
  const normalized = label.toLowerCase().trim();
  return DESTRUCTIVE_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

const SENSITIVE_INPUT_TYPES = new Set(["password"]);

const SENSITIVE_NAME_PATTERN = /card|cvv|cvc|ssn|social.?security|routing.?number|account.?number|iban|swift/i;

export function isSensitiveField(input: { type?: string | null; name?: string | null; id?: string | null }): boolean {
  if (input.type && SENSITIVE_INPUT_TYPES.has(input.type.toLowerCase())) return true;
  const identifier = `${input.name ?? ""} ${input.id ?? ""}`;
  return SENSITIVE_NAME_PATTERN.test(identifier);
}

export const CRAWL_LIMITS = {
  defaultMaxPages: 10,
  hardMaxPages: 25,
  maxInteractionsPerPage: 3,
  maxInteractionsPerSession: 50,
} as const;

export function isSameOrigin(url: string, originUrl: string): boolean {
  try {
    return new URL(url).origin === new URL(originUrl).origin;
  } catch {
    return false;
  }
}
