"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { TEST_PLAN_SYSTEM_PROMPT, buildTestPlanPrompt } from "@/lib/ai/prompts/test-planning";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

const generateSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().min(10, "Add a bit more detail about what needs testing."),
});

export async function listTestPlans() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.testPlan.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } });
}

export async function generateTestPlan(_prevState: string | undefined, formData: FormData) {
  const parsed = generateSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, projectId, module: QAModule.TEST_PLANNING });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.TEST_PLANNING, TEST_PLAN_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildTestPlanPrompt(parsed.data.title, parsed.data.description) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const plan = extractJson<{
    scope: string;
    entryCriteria: string;
    exitCriteria: string;
    riskMatrix: { area: string; risk: string; level: string }[];
    milestones: { name: string; description: string }[];
    coverage: string[];
  }>(result.content);

  if (!plan) {
    return "The AI didn't return a parseable test plan. Try again, or try a different model.";
  }

  await prisma.testPlan.create({
    data: {
      projectId,
      title: parsed.data.title,
      scope: plan.scope ?? "",
      entryCriteria: plan.entryCriteria ?? "",
      exitCriteria: plan.exitCriteria ?? "",
      riskMatrix: plan.riskMatrix ?? [],
      milestones: plan.milestones ?? [],
      content: { coverage: plan.coverage ?? [] },
    },
  });

  await notify(await getCurrentUserId(), "test_plan_generated", `Generated test plan "${parsed.data.title}"`, "/test-planning");

  revalidatePath("/test-planning");
  return "OK";
}

export async function deleteTestPlan(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.testPlan.deleteMany({ where: { id, projectId } });
  revalidatePath("/test-planning");
}
