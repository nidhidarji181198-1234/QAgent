"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";

const TEMPLATE_TYPES = [
  "requirement",
  "test-case",
  "bug",
  "automation",
  "api",
  "report",
] as const;

const templateSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  type: z.enum(TEMPLATE_TYPES),
  description: z.string().optional(),
  content: z.string().min(5, "Template content is too short."),
});

export async function listTemplates() {
  const orgId = await getCurrentOrgId();
  return prisma.template.findMany({ where: { orgId }, orderBy: { createdAt: "desc" } });
}

export async function createTemplate(_prevState: string | undefined, formData: FormData) {
  const parsed = templateSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    description: formData.get("description") || undefined,
    content: formData.get("content"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  await prisma.template.create({
    data: {
      orgId,
      name: parsed.data.name,
      type: parsed.data.type,
      description: parsed.data.description ?? null,
      content: { body: parsed.data.content },
    },
  });

  revalidatePath("/templates");
  return "OK";
}

export async function deleteTemplate(id: string) {
  const orgId = await getCurrentOrgId();
  await prisma.template.deleteMany({ where: { id, orgId } });
  revalidatePath("/templates");
}

export async function toggleShareTemplate(id: string, isShared: boolean) {
  const orgId = await getCurrentOrgId();
  await prisma.template.updateMany({ where: { id, orgId }, data: { isShared } });
  revalidatePath("/templates");
  revalidatePath("/marketplace");
}
