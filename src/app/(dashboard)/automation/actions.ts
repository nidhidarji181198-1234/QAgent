"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { AUTOMATION_SYSTEM_PROMPT, buildAutomationPrompt } from "@/lib/ai/prompts/automation";
import { stripCodeFence } from "@/lib/ai/code";
import { notify } from "@/lib/notifications";

export async function listTestCasesForSelect() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.testCase.findMany({
    where: { projectId },
    select: { id: true, title: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function listAutomationScripts() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.automationScript.findMany({
    where: { projectId },
    include: { testCase: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
  });
}

const generateSchema = z.object({
  testCaseId: z.string().min(1, "Pick a test case to automate."),
});

export async function generateAndSaveAutomationScript(params: {
  orgId: string;
  projectId: string;
  title: string;
  steps: string[];
  expectedResult: string;
  preconditions?: string | null;
  testCaseId?: string;
}): Promise<string> {
  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId: params.orgId, projectId: params.projectId, module: QAModule.AUTOMATION });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(params.orgId, QAModule.AUTOMATION, AUTOMATION_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: buildAutomationPrompt({
            title: params.title,
            steps: params.steps,
            expectedResult: params.expectedResult,
            preconditions: params.preconditions,
          }),
        },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const code = stripCodeFence(result.content);
  if (!code) return "The AI didn't return any code. Try again.";

  await prisma.automationScript.create({
    data: {
      projectId: params.projectId,
      testCaseId: params.testCaseId,
      name: params.title,
      code,
      generatedByAI: true,
    },
  });

  await notify(await getCurrentUserId(), "automation_generated", `Generated Playwright script for "${params.title}"`, "/automation");

  revalidatePath("/automation");
  return "OK";
}

export async function generateAutomationScript(_prevState: string | undefined, formData: FormData) {
  const parsed = generateSchema.safeParse({ testCaseId: formData.get("testCaseId") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const testCase = await prisma.testCase.findFirst({
    where: { id: parsed.data.testCaseId, projectId },
  });
  if (!testCase) return "That test case no longer exists.";

  const steps = Array.isArray(testCase.steps)
    ? (testCase.steps as unknown[]).filter((s): s is string => typeof s === "string")
    : [];

  return generateAndSaveAutomationScript({
    orgId,
    projectId,
    title: testCase.title,
    steps,
    expectedResult: testCase.expectedResult,
    preconditions: testCase.preconditions,
    testCaseId: testCase.id,
  });
}

export async function deleteAutomationScript(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.automationScript.deleteMany({ where: { id, projectId } });
  revalidatePath("/automation");
}
