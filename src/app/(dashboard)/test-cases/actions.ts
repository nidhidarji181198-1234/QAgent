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
import { findOrCreateJiraTicketRecord } from "@/lib/integrations/ticket-linking";
import { addJiraComment } from "@/lib/integrations/jira";
import { getJiraCredentials } from "@/app/(dashboard)/settings/integrations/actions";

const generateSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().min(10, "Add a bit more detail about the feature."),
});

export async function listTestCases() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.testCase.findMany({
    where: { projectId },
    include: { ticket: { select: { externalId: true, source: true } } },
    orderBy: { createdAt: "desc" },
  });
}

const VALID_PRIORITIES = new Set(Object.values(Priority));
const VALID_SEVERITIES = new Set(Object.values(Severity));

export async function generateAndSaveTestCases(params: {
  orgId: string;
  projectId: string;
  title: string;
  description: string;
  ticketId?: string;
}): Promise<string> {
  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId: params.orgId, projectId: params.projectId, module: QAModule.TEST_CASES });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(params.orgId, QAModule.TEST_CASES, TEST_CASE_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildTestCasePrompt(params.title, params.description) },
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
      projectId: params.projectId,
      ticketId: params.ticketId,
      title: tc.title || "Untitled test case",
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
    `Generated ${parsedResult.testCases.length} test case(s) for "${params.title}"`,
    "/test-cases",
  );

  revalidatePath("/test-cases");
  return "OK";
}

export async function generateTestCases(_prevState: string | undefined, formData: FormData) {
  const parsed = generateSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  return generateAndSaveTestCases({
    orgId,
    projectId,
    title: parsed.data.title,
    description: parsed.data.description,
  });
}

const jiraFetchSchema = z.object({
  ticketKey: z
    .string()
    .min(1, "Enter a Jira ticket key, e.g. QA-123")
    .regex(/^[A-Za-z0-9]+-\d+$/, "Should look like QA-123"),
});

export async function fetchAndGenerateTestCasesFromJira(
  _prevState: string | undefined,
  formData: FormData,
) {
  const parsed = jiraFetchSchema.safeParse({ ticketKey: formData.get("ticketKey") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  let ticketRecord;
  try {
    ticketRecord = await findOrCreateJiraTicketRecord({ orgId, projectId, ticketKey: parsed.data.ticketKey });
  } catch (err) {
    return (err as Error).message;
  }

  const description = [
    ticketRecord.issue.description,
    `\n(From Jira: ${ticketRecord.issue.issueType}, status ${ticketRecord.issue.status})`,
  ]
    .filter(Boolean)
    .join("\n");

  return generateAndSaveTestCases({
    orgId,
    projectId,
    title: `[${ticketRecord.externalId}] ${ticketRecord.issue.summary}`,
    description: description || ticketRecord.issue.summary,
    ticketId: ticketRecord.id,
  });
}

export async function pushTestCasesToJira(
  testCaseIds: string[],
  ticketKey: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (testCaseIds.length === 0) return { ok: false, error: "Select at least one test case." };
  if (!/^[A-Za-z0-9]+-\d+$/.test(ticketKey)) {
    return { ok: false, error: "Enter a valid Jira ticket key, e.g. QA-123." };
  }

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const creds = await getJiraCredentials();
  if (!creds) return { ok: false, error: "Connect Jira in Settings → Integrations first." };

  const testCases = await prisma.testCase.findMany({
    where: { id: { in: testCaseIds }, projectId },
  });
  if (testCases.length === 0) return { ok: false, error: "Those test cases no longer exist." };

  const body = [
    `${testCases.length} test case(s) from QAgent:`,
    ...testCases.map((tc, i) => {
      const steps = Array.isArray(tc.steps)
        ? (tc.steps as unknown[]).filter((s): s is string => typeof s === "string")
        : [];
      return [
        `${i + 1}. ${tc.title} [${tc.priority}/${tc.severity}]`,
        steps.length ? `Steps: ${steps.join(" -> ")}` : null,
        `Expected: ${tc.expectedResult}`,
      ]
        .filter(Boolean)
        .join("\n");
    }),
  ].join("\n\n");

  try {
    await addJiraComment(creds, ticketKey, body);
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }

  await prisma.testCase.updateMany({
    where: { id: { in: testCaseIds }, projectId },
    data: { jiraTicketKey: ticketKey, jiraPushedAt: new Date() },
  });

  await notify(
    await getCurrentUserId(),
    "test_cases_pushed_jira",
    `Pushed ${testCases.length} test case(s) to Jira ${ticketKey}`,
    "/test-cases",
  );

  revalidatePath("/test-cases");
  return { ok: true };
}

export async function deleteTestCase(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.testCase.deleteMany({ where: { id, projectId } });
  revalidatePath("/test-cases");
}
