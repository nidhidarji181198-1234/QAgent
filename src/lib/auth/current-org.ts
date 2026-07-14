import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * v1 has no org switcher yet — a user's "current" org is simply the first
 * one they belong to. Multi-org selection can layer on top of this later
 * without changing callers.
 */
export async function getCurrentOrgId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated.");
  }

  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) {
    throw new Error("No organization found for this user.");
  }

  return membership.orgId;
}

export async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated.");
  }
  return session.user.id;
}
