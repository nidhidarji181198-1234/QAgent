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
import { API_AUTOMATION_SYSTEM_PROMPT, buildApiAutomationPrompt } from "@/lib/ai/prompts/api-automation";
import { stripCodeFence } from "@/lib/ai/code";
import { notify } from "@/lib/notifications";

function isApiTagged(tags: unknown): boolean {
  return Array.isArray(tags) && tags.includes("api");
}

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
    include: { testCase: { select: { title: true, tags: true } } },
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
  /** "api" generates a Playwright request-fixture API test instead of browser/page automation. */
  style?: "ui" | "api";
}): Promise<string> {
  const isApi = params.style === "api";

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId: params.orgId, projectId: params.projectId, module: QAModule.AUTOMATION });
  } catch (err) {
    return (err as Error).message;
  }

  const defaultPrompt = isApi ? API_AUTOMATION_SYSTEM_PROMPT : AUTOMATION_SYSTEM_PROMPT;
  const systemPrompt = await getEffectiveSystemPrompt(params.orgId, QAModule.AUTOMATION, defaultPrompt);

  const testCaseInput = {
    title: params.title,
    steps: params.steps,
    expectedResult: params.expectedResult,
    preconditions: params.preconditions,
  };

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
          content: isApi ? buildApiAutomationPrompt(testCaseInput) : buildAutomationPrompt(testCaseInput),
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

  const label = isApi ? "API automation script" : "Playwright script";
  await notify(await getCurrentUserId(), "automation_generated", `Generated ${label} for "${params.title}"`, "/automation");

  revalidatePath("/automation");
  if (isApi) revalidatePath("/api-testing");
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
    // Automation Studio's own picker already lists API-tagged test cases (they're TestCase rows
    // like any other) — auto-detect so selecting one there also produces correct API-style code
    // instead of nonsensical browser automation, regardless of which entry point was used.
    style: isApiTagged(testCase.tags) ? "api" : "ui",
  });
}

/** Triggered directly from an API test case row in API Testing — see generateAndSaveAutomationScript. */
export async function generateApiAutomationScript(
  testCaseId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const testCase = await prisma.testCase.findFirst({ where: { id: testCaseId, projectId } });
  if (!testCase) return { ok: false, error: "That test case no longer exists." };

  const steps = Array.isArray(testCase.steps)
    ? (testCase.steps as unknown[]).filter((s): s is string => typeof s === "string")
    : [];

  const result = await generateAndSaveAutomationScript({
    orgId,
    projectId,
    title: testCase.title,
    steps,
    expectedResult: testCase.expectedResult,
    preconditions: testCase.preconditions,
    testCaseId: testCase.id,
    style: "api",
  });

  return result === "OK" ? { ok: true } : { ok: false, error: result };
}

export async function deleteAutomationScript(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.automationScript.deleteMany({ where: { id, projectId } });
  revalidatePath("/automation");
}
