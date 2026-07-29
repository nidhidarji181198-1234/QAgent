import { cache } from "react";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * Shared, request-memoized session lookup — both getCurrentOrgId() and getCurrentUserId()
 * need "the authenticated user," and without sharing this they'd each trigger their own
 * auth() call (which validates/slides the session against the DB) even though cache()
 * already dedupes each of them individually. Funneling both through one cached call means
 * a page that uses both only pays for auth() once, not twice.
 */
const getRequiredSession = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated.");
  }
  return session;
});

/**
 * v1 has no org switcher yet — a user's "current" org is simply the first
 * one they belong to. Multi-org selection can layer on top of this later
 * without changing callers.
 *
 * Wrapped in React's cache() so the many call sites that each independently
 * need "the current org" within one request/render (every list/data-fetching
 * function on a page) share a single auth() + membership lookup instead of
 * repeating both on every call — this was the single biggest contributor to
 * slow navigation (up to 5 redundant DB round trips on some pages).
 */
export const getCurrentOrgId = cache(async (): Promise<string> => {
  const session = await getRequiredSession();

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) {
    throw new Error("No organization found for this user.");
  }

  return membership.orgId;
});

export const getCurrentUserId = cache(async (): Promise<string> => {
  const session = await getRequiredSession();
  return session.user.id;
});
