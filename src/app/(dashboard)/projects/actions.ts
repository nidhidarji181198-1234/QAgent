"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";

const projectSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  key: z
    .string()
    .min(2, "Key must be at least 2 characters")
    .max(10, "Key must be 10 characters or fewer")
    .regex(/^[A-Za-z0-9]+$/, "Key must be letters/numbers only"),
  description: z.string().optional(),
});

export async function listProjects() {
  const orgId = await getCurrentOrgId();
  return prisma.project.findMany({
    where: { orgId },
    orderBy: { createdAt: "asc" },
    include: {
      _count: {
        select: { requirements: true, tickets: true, testCases: true, bugs: true },
      },
    },
  });
}

export async function createProject(_prevState: string | undefined, formData: FormData) {
  const parsed = projectSchema.safeParse({
    name: formData.get("name"),
    key: formData.get("key"),
    description: formData.get("description") || undefined,
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const key = parsed.data.key.toUpperCase();

  const existing = await prisma.project.findUnique({ where: { orgId_key: { orgId, key } } });
  if (existing) return `A project with key "${key}" already exists.`;

  await prisma.project.create({
    data: {
      orgId,
      name: parsed.data.name,
      key,
      description: parsed.data.description ?? null,
    },
  });

  revalidatePath("/projects");
  return "OK";
}

export async function deleteProject(id: string) {
  const orgId = await getCurrentOrgId();
  const count = await prisma.project.count({ where: { orgId } });
  if (count <= 1) return "Can't delete your only project.";
  await prisma.project.deleteMany({ where: { id, orgId } });
  revalidatePath("/projects");
}
