"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { TEST_DATA_SYSTEM_PROMPT, buildTestDataPrompt } from "@/lib/ai/prompts/test-data";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

const generateSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().min(10, "Describe the dataset you need in a bit more detail."),
  format: z.enum(["JSON", "CSV", "SQL"]),
});

export async function listTestDataSets() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.testDataSet.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } });
}

export async function generateAndSaveTestData(params: {
  orgId: string;
  projectId: string;
  name: string;
  description: string;
  format: "JSON" | "CSV" | "SQL";
}): Promise<string> {
  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId: params.orgId, projectId: params.projectId, module: QAModule.TEST_DATA });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(params.orgId, QAModule.TEST_DATA, TEST_DATA_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildTestDataPrompt(params.description) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const generated = extractJson<{
    columns: { name: string; type: string }[];
    rows: Record<string, unknown>[];
  }>(result.content);

  if (!generated?.rows?.length || !generated.columns?.length) {
    return "The AI didn't return a parseable dataset. Try again, or try a different model.";
  }

  await prisma.testDataSet.create({
    data: {
      projectId: params.projectId,
      name: params.name,
      format: params.format,
      schema: generated.columns as Prisma.InputJsonValue,
      data: generated.rows as unknown as Prisma.InputJsonValue,
      rowCount: generated.rows.length,
    },
  });

  await notify(await getCurrentUserId(), "test_data_generated", `Generated dataset "${params.name}"`, "/test-data");

  revalidatePath("/test-data");
  return "OK";
}

export async function generateTestData(_prevState: string | undefined, formData: FormData) {
  const parsed = generateSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    format: formData.get("format"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  return generateAndSaveTestData({ orgId, projectId, ...parsed.data });
}

export async function deleteTestDataSet(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.testDataSet.deleteMany({ where: { id, projectId } });
  revalidatePath("/test-data");
}
