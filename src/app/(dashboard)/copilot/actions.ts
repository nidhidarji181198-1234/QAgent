"use server";

import { QAModule } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { COPILOT_SYSTEM_PROMPT, buildCopilotPrompt, type CopilotCandidate } from "@/lib/ai/prompts/copilot";
import { extractJson } from "@/lib/ai/json";
import { generateAndSaveTestCases } from "@/app/(dashboard)/test-cases/actions";
import { generateAndSaveTestData } from "@/app/(dashboard)/test-data/actions";
import { generateAndSaveAutomationScript } from "@/app/(dashboard)/automation/actions";
import { generateAndSaveApiTestCases } from "@/app/(dashboard)/api-testing/actions";

export interface CopilotPreview {
  matchedArtifact: {
    type: "requirement" | "ticket" | "none";
    id: string | null;
    title: string | null;
    confidence: "high" | "medium" | "low";
    reasoning: string;
  };
  featureSummary: string;
  testScenarios: string[];
  testCasesOutline: { estimatedCount: number; highlights: string[] };
  testDataOutline: { estimatedCount: number; highlights: string[] };
  automationOutline: { title: string; steps: string[]; expectedResult: string; preconditions: string | null };
  apiTestsOutline: { applicable: boolean; highlights: string[] };
  exploratoryIdeas: string[];
  risks: { risk: string; severity: "LOW" | "MEDIUM" | "HIGH"; rationale: string }[];
  missingValidations: string[];
  regressionReminders: string[];
}

/** Step 1: match + lightweight multi-area preview. Writes nothing. */
export async function runCopilotAnalysis(
  freeText: string,
): Promise<{ ok: true; preview: CopilotPreview } | { ok: false; error: string }> {
  const trimmed = freeText.trim();
  if (trimmed.length < 10) {
    return { ok: false, error: "Describe what you're testing in a bit more detail." };
  }

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const [requirements, tickets] = await Promise.all([
    prisma.requirement.findMany({ where: { projectId }, select: { id: true, title: true } }),
    prisma.ticket.findMany({ where: { projectId }, select: { id: true, title: true } }),
  ]);
  const candidates: CopilotCandidate[] = [
    ...requirements.map((r) => ({ type: "requirement" as const, id: r.id, title: r.title })),
    ...tickets.map((t) => ({ type: "ticket" as const, id: t.id, title: t.title })),
  ];

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, projectId, module: QAModule.COPILOT });
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.COPILOT, COPILOT_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildCopilotPrompt(trimmed, candidates) },
      ],
    });
  } catch (err) {
    return { ok: false, error: `AI request failed: ${(err as Error).message}` };
  }

  const preview = extractJson<CopilotPreview>(result.content);
  if (!preview?.matchedArtifact || !preview.featureSummary) {
    return { ok: false, error: "The AI didn't return a parseable plan. Try again, or try a different model." };
  }
  return { ok: true, preview };
}

type ConfirmResult = { ok: true } | { ok: false; error: string };

/** Step 2 confirm actions — each calls the real per-module helper, only on explicit Create. */

export async function createTestCasesFromCopilot(params: {
  title: string;
  description: string;
  ticketId?: string;
}): Promise<ConfirmResult> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const result = await generateAndSaveTestCases({ orgId, projectId, ...params });
  return result === "OK" ? { ok: true } : { ok: false, error: result };
}

export async function createTestDataFromCopilot(params: {
  name: string;
  description: string;
  format: "JSON" | "CSV" | "SQL";
}): Promise<ConfirmResult> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const result = await generateAndSaveTestData({ orgId, projectId, ...params });
  return result === "OK" ? { ok: true } : { ok: false, error: result };
}

export async function createAutomationFromCopilot(params: {
  title: string;
  steps: string[];
  expectedResult: string;
  preconditions?: string | null;
}): Promise<ConfirmResult> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const result = await generateAndSaveAutomationScript({ orgId, projectId, ...params });
  return result === "OK" ? { ok: true } : { ok: false, error: result };
}

export async function createApiTestsFromCopilot(params: {
  endpointDescription: string;
}): Promise<ConfirmResult> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const result = await generateAndSaveApiTestCases({ orgId, projectId, ...params });
  return result === "OK" ? { ok: true } : { ok: false, error: result };
}
