import { prisma } from "@/lib/db/prisma";

/**
 * v1 has no project switcher yet — "current" project is the org's first one
 * (the seed script always creates one). Swappable for a real selector later
 * without changing callers.
 *
 * Registration doesn't create a starter project the way the seed script does, so an org can
 * legitimately have zero projects here — self-heal by lazily provisioning a default one instead
 * of throwing, so every module (dashboard, test cases, bugs, etc.) keeps working for any account.
 */
export async function getCurrentProjectId(orgId: string): Promise<string> {
  const project = await prisma.project.findFirst({
    where: { orgId },
    orderBy: { createdAt: "asc" },
  });

  if (project) return project.id;

  const created = await prisma.project.create({
    data: {
      orgId,
      key: "QA",
      name: "Sample QA Project",
      description: "Default starter project.",
    },
  });

  return created.id;
}
