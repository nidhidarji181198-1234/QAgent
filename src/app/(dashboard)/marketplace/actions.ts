"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { notify } from "@/lib/notifications";

export async function listSharedPrompts() {
  const orgId = await getCurrentOrgId();
  const prompts = await prisma.prompt.findMany({
    where: { isShared: true },
    include: { org: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return prompts.map((p) => ({ ...p, isMine: p.orgId === orgId }));
}

export async function listSharedTemplates() {
  const orgId = await getCurrentOrgId();
  const templates = await prisma.template.findMany({
    where: { isShared: true },
    include: { org: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return templates.map((t) => ({ ...t, isMine: t.orgId === orgId }));
}

export async function importPrompt(id: string) {
  const orgId = await getCurrentOrgId();
  const userId = await getCurrentUserId();
  const source = await prisma.prompt.findFirst({ where: { id, isShared: true } });
  if (!source) return;

  await prisma.prompt.create({
    data: {
      orgId,
      module: source.module,
      name: `${source.name} (imported)`,
      description: source.description,
      content: source.content,
      createdById: userId,
    },
  });

  await notify(userId, "prompt_imported", `Imported "${source.name}" from Marketplace`, "/prompts");
  revalidatePath("/prompts");
}

export async function importTemplate(id: string) {
  const orgId = await getCurrentOrgId();
  const userId = await getCurrentUserId();
  const source = await prisma.template.findFirst({ where: { id, isShared: true } });
  if (!source) return;

  await prisma.template.create({
    data: {
      orgId,
      type: source.type,
      name: `${source.name} (imported)`,
      description: source.description,
      content: source.content as object,
      createdById: userId,
    },
  });

  await notify(userId, "template_imported", `Imported "${source.name}" from Marketplace`, "/templates");
  revalidatePath("/templates");
}
