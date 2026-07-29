import { cache } from "react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

/**
 * v1 has no project switcher yet — "current" project is the org's first one
 * (the seed script always creates one). Swappable for a real selector later
 * without changing callers.
 *
 * Registration doesn't create a starter project the way the seed script does, so an org can
 * legitimately have zero projects here — self-heal by lazily provisioning a default one instead
 * of throwing, so every module (dashboard, test cases, bugs, etc.) keeps working for any account.
 *
 * Wrapped in React's cache() — same reasoning as getCurrentOrgId(): every list/data-fetching
 * function on a page independently resolves "the current project," so memoizing per orgId
 * within a request avoids repeating the lookup on every call site of a single page load.
 */
export const getCurrentProjectId = cache(async (orgId: string): Promise<string> => {
  const project = await prisma.project.findFirst({
    where: { orgId },
    orderBy: { createdAt: "asc" },
  });

  if (project) return project.id;

  try {
    const created = await prisma.project.create({
      data: {
        orgId,
        key: "QA",
        name: "Sample QA Project",
        description: "Default starter project.",
      },
    });
    return created.id;
  } catch (err) {
    // Two requests racing to provision the first project for a brand-new org both pass the
    // findFirst check above before either has committed a create — the `[orgId, key]` unique
    // constraint lets exactly one insert win. The loser lands here: re-fetch instead of
    // treating this as a real error, so it silently converges on the winner's row rather than
    // crashing or (if the constraint didn't exist) creating an orphaned duplicate.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const winner = await prisma.project.findFirst({ where: { orgId }, orderBy: { createdAt: "asc" } });
      if (winner) return winner.id;
    }
    throw err;
  }
});
