"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule, TestCaseFormat, Priority, Severity } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { API_TEST_SYSTEM_PROMPT, buildApiTestPrompt } from "@/lib/ai/prompts/api-testing";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

const generateSchema = z.object({
  endpointDescription: z.string().min(15, "Describe the endpoint in a bit more detail."),
});

const VALID_PRIORITIES = new Set(Object.values(Priority));
const VALID_SEVERITIES = new Set(Object.values(Severity));

export async function listApiTestCases() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const cases = await prisma.testCase.findMany({
    where: { projectId },
    include: { automationScripts: { select: { id: true }, take: 1 } },
    orderBy: { createdAt: "desc" },
  });
  return cases.filter((tc) => {
    const tags = Array.isArray(tc.tags) ? (tc.tags as unknown[]) : [];
    return tags.includes("api");
  });
}

export async function generateAndSaveApiTestCases(params: {
  orgId: string;
  projectId: string;
  endpointDescription: string;
}): Promise<string> {
  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId: params.orgId, projectId: params.projectId, module: QAModule.API_TESTING });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(params.orgId, QAModule.API_TESTING, API_TEST_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildApiTestPrompt(params.endpointDescription) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const parsedResult = extractJson<{
    testCases: {
      title: string;
      tags: string[];
      steps: string[];
      expectedResult: string;
      priority: string;
      severity: string;
    }[];
  }>(result.content);

  if (!parsedResult?.testCases?.length) {
    return "The AI didn't return parseable API test cases. Try again, or try a different model.";
  }

  await prisma.testCase.createMany({
    data: parsedResult.testCases.map((tc) => ({
      projectId: params.projectId,
      title: tc.title || "Untitled API test case",
      format: TestCaseFormat.MANUAL,
      tags: Array.from(new Set([...(Array.isArray(tc.tags) ? tc.tags : []), "api"])),
      steps: Array.isArray(tc.steps) ? tc.steps : [],
      expectedResult: tc.expectedResult ?? "",
      priority: VALID_PRIORITIES.has(tc.priority as Priority) ? (tc.priority as Priority) : Priority.MEDIUM,
      severity: VALID_SEVERITIES.has(tc.severity as Severity) ? (tc.severity as Severity) : Severity.MINOR,
    })),
  });

  await notify(
    await getCurrentUserId(),
    "api_tests_generated",
    `Generated ${parsedResult.testCases.length} API test case(s)`,
    "/api-testing",
  );

  revalidatePath("/api-testing");
  return "OK";
}

export async function generateApiTestCases(_prevState: string | undefined, formData: FormData) {
  const parsed = generateSchema.safeParse({ endpointDescription: formData.get("endpointDescription") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  return generateAndSaveApiTestCases({ orgId, projectId, endpointDescription: parsed.data.endpointDescription });
}

export async function deleteApiTestCase(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.testCase.deleteMany({ where: { id, projectId } });
  revalidatePath("/api-testing");
}
