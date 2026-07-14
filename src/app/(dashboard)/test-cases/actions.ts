"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule, TestCaseFormat, Priority, Severity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { TEST_CASE_SYSTEM_PROMPT, buildTestCasePrompt } from "@/lib/ai/prompts/test-cases";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

const generateSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().min(10, "Add a bit more detail about the feature."),
});

export async function listTestCases() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.testCase.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } });
}

const VALID_PRIORITIES = new Set(Object.values(Priority));
const VALID_SEVERITIES = new Set(Object.values(Severity));

export async function generateTestCases(_prevState: string | undefined, formData: FormData) {
  const parsed = generateSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, projectId, module: QAModule.TEST_CASES });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.TEST_CASES, TEST_CASE_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildTestCasePrompt(parsed.data.title, parsed.data.description) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const parsedResult = extractJson<{
    testCases: {
      title: string;
      format: string;
      tags: string[];
      steps: string[];
      expectedResult: string;
      preconditions?: string;
      postconditions?: string;
      priority: string;
      severity: string;
    }[];
  }>(result.content);

  if (!parsedResult?.testCases?.length) {
    return "The AI didn't return parseable test cases. Try again, or try a different model.";
  }

  await prisma.testCase.createMany({
    data: parsedResult.testCases.map((tc) => ({
      projectId,
      title: tc.title,
      format: tc.format === "BDD" ? TestCaseFormat.BDD : TestCaseFormat.MANUAL,
      tags: Array.isArray(tc.tags) ? tc.tags : [],
      steps: Array.isArray(tc.steps) ? tc.steps : [],
      expectedResult: tc.expectedResult ?? "",
      preconditions: tc.preconditions ?? null,
      postconditions: tc.postconditions ?? null,
      priority: VALID_PRIORITIES.has(tc.priority as Priority) ? (tc.priority as Priority) : Priority.MEDIUM,
      severity: VALID_SEVERITIES.has(tc.severity as Severity) ? (tc.severity as Severity) : Severity.MINOR,
    })),
  });

  await notify(
    await getCurrentUserId(),
    "test_cases_generated",
    `Generated ${parsedResult.testCases.length} test case(s) for "${parsed.data.title}"`,
    "/test-cases",
  );

  revalidatePath("/test-cases");
  return "OK";
}

export async function deleteTestCase(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.testCase.deleteMany({ where: { id, projectId } });
  revalidatePath("/test-cases");
}
