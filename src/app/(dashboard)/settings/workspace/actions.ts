"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { auth } from "@/lib/auth/auth";

export async function getWorkspaceData() {
  const orgId = await getCurrentOrgId();
  const session = await auth();

  const [org, memberships] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: orgId } }),
    prisma.membership.findMany({
      where: { orgId },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const currentMembership = memberships.find((m) => m.userId === session?.user?.id);

  return { org, memberships, canManage: currentMembership?.role === "OWNER" || currentMembership?.role === "ADMIN" };
}

const renameSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
});

export async function renameWorkspace(_prevState: string | undefined, formData: FormData) {
  const parsed = renameSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const session = await auth();
  const membership = await prisma.membership.findFirst({
    where: { orgId, userId: session?.user?.id },
  });
  if (membership?.role !== "OWNER" && membership?.role !== "ADMIN") {
    return "Only workspace owners and admins can rename the workspace.";
  }

  await prisma.organization.update({ where: { id: orgId }, data: { name: parsed.data.name } });

  revalidatePath("/settings/workspace");
  return "OK";
}
