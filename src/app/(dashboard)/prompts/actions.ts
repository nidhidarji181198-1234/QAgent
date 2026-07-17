"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";

const promptSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  module: z.nativeEnum(QAModule),
  content: z.string().min(10, "Prompt content is too short."),
  description: z.string().optional(),
});

export async function listPrompts() {
  const orgId = await getCurrentOrgId();
  return prisma.prompt.findMany({ where: { orgId }, orderBy: { createdAt: "desc" } });
}

export async function createPrompt(_prevState: string | undefined, formData: FormData) {
  const parsed = promptSchema.safeParse({
    name: formData.get("name"),
    module: formData.get("module"),
    content: formData.get("content"),
    description: formData.get("description") || undefined,
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  await prisma.prompt.create({
    data: {
      orgId,
      name: parsed.data.name,
      module: parsed.data.module,
      content: parsed.data.content,
      description: parsed.data.description ?? null,
    },
  });

  revalidatePath("/prompts");
  return "OK";
}

export async function updatePromptContent(id: string, content: string) {
  const orgId = await getCurrentOrgId();
  await prisma.prompt.updateMany({ where: { id, orgId }, data: { content } });
  revalidatePath("/prompts");
}

/** Marks one prompt as the active override for its module, deactivating any other. */
export async function setActivePrompt(id: string) {
  const orgId = await getCurrentOrgId();
  const prompt = await prisma.prompt.findFirst({ where: { id, orgId } });
  if (!prompt) return;

  await prisma.$transaction([
    prisma.prompt.updateMany({
      where: { orgId, module: prompt.module, isDefault: true },
      data: { isDefault: false },
    }),
    prisma.prompt.update({ where: { id }, data: { isDefault: true } }),
  ]);

  revalidatePath("/prompts");
}

export async function deactivatePrompt(id: string) {
  const orgId = await getCurrentOrgId();
  await prisma.prompt.updateMany({ where: { id, orgId }, data: { isDefault: false } });
  revalidatePath("/prompts");
}

export async function deletePrompt(id: string) {
  const orgId = await getCurrentOrgId();
  await prisma.prompt.deleteMany({ where: { id, orgId } });
  revalidatePath("/prompts");
}

export async function toggleSharePrompt(id: string, isShared: boolean) {
  const orgId = await getCurrentOrgId();
  await prisma.prompt.updateMany({ where: { id, orgId }, data: { isShared } });
  revalidatePath("/prompts");
  revalidatePath("/marketplace");
}
