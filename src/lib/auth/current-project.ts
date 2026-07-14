import { prisma } from "@/lib/db/prisma";

/**
 * v1 has no project switcher yet — "current" project is the org's first one
 * (the seed script always creates one). Swappable for a real selector later
 * without changing callers.
 */
export async function getCurrentProjectId(orgId: string): Promise<string> {
  const project = await prisma.project.findFirst({
    where: { orgId },
    orderBy: { createdAt: "asc" },
  });

  if (!project) {
    throw new Error("No project found for this organization yet.");
  }

  return project.id;
}
