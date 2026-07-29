"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule, RequirementSourceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import {
  REQUIREMENT_ANALYSIS_SYSTEM_PROMPT,
  buildRequirementAnalysisPrompt,
} from "@/lib/ai/prompts/requirements";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

const analyzeSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  rawContent: z.string().min(20, "Paste at least a few sentences of requirement text."),
});

interface AnalysisResult {
  summary: string;
  ambiguities: string[];
  userStories: { as: string; iWant: string; soThat: string }[];
  acceptanceCriteria: string[];
  edgeCases: string[];
  assumptions: string[];
  businessRules: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  risks: string[];
}

export async function listRequirements() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  // rawContent (the full pasted/uploaded source text) and fileUrl aren't rendered anywhere in
  // the list view — excluding them avoids shipping potentially large payloads on every load.
  return prisma.requirement.findMany({
    where: { projectId },
    select: {
      id: true,
      title: true,
      createdAt: true,
      aiSummary: true,
      ambiguities: true,
      userStories: true,
      acceptanceCriteria: true,
      edgeCases: true,
      assumptions: true,
      businessRules: true,
      functionalRequirements: true,
      nonFunctionalRequirements: true,
      risks: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function analyzeRequirement(_prevState: string | undefined, formData: FormData) {
  const parsed = analyzeSchema.safeParse({
    title: formData.get("title"),
    rawContent: formData.get("rawContent"),
  });

  if (!parsed.success) {
    return parsed.error.issues[0]?.message ?? "Invalid input.";
  }

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, projectId, module: QAModule.REQUIREMENTS });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(
    orgId,
    QAModule.REQUIREMENTS,
    REQUIREMENT_ANALYSIS_SYSTEM_PROMPT,
  );

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildRequirementAnalysisPrompt(parsed.data.rawContent) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const analysis = extractJson<AnalysisResult>(result.content);
  if (!analysis) {
    return "The AI didn't return a parseable analysis. Try again, or try a different model.";
  }

  await prisma.requirement.create({
    data: {
      projectId,
      title: parsed.data.title,
      sourceType: RequirementSourceType.PASTED_TEXT,
      rawContent: parsed.data.rawContent,
      aiSummary: analysis.summary ?? null,
      ambiguities: analysis.ambiguities ?? [],
      userStories: analysis.userStories ?? [],
      acceptanceCriteria: analysis.acceptanceCriteria ?? [],
      edgeCases: analysis.edgeCases ?? [],
      assumptions: analysis.assumptions ?? [],
      businessRules: analysis.businessRules ?? [],
      functionalRequirements: analysis.functionalRequirements ?? [],
      nonFunctionalRequirements: analysis.nonFunctionalRequirements ?? [],
      risks: analysis.risks ?? [],
    },
  });

  await notify(await getCurrentUserId(), "requirement_analyzed", `Analyzed requirement "${parsed.data.title}"`, "/requirements");

  revalidatePath("/requirements");
  return "OK";
}

export async function deleteRequirement(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.requirement.deleteMany({ where: { id, projectId } });
  revalidatePath("/requirements");
}
