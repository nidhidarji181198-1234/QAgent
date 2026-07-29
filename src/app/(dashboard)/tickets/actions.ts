"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule, TicketSource } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { TICKET_ANALYSIS_SYSTEM_PROMPT, buildTicketAnalysisPrompt } from "@/lib/ai/prompts/tickets";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";
import { getJiraCredentials } from "@/app/(dashboard)/settings/integrations/actions";
import { fetchJiraIssue } from "@/lib/integrations/jira";

const analyzeSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().min(10, "Add a bit more ticket detail to analyze."),
});

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

export async function listTickets() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.ticket.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } });
}

async function analyzeAndSaveTicket(params: {
  orgId: string;
  projectId: string;
  title: string;
  description: string;
  source: TicketSource;
  externalId?: string;
}): Promise<string> {
  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId: params.orgId, projectId: params.projectId, module: QAModule.TICKETS });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(params.orgId, QAModule.TICKETS, TICKET_ANALYSIS_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildTicketAnalysisPrompt(params.title, params.description) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const analysis = extractJson<{
    functionalExplanation: string;
    backendImpact: string;
    frontendImpact: string;
    apiImpact: string;
    dbImpact: string;
    smokeTests: string[];
    sanityTests: string[];
    regressionTests: string[];
    exploratoryTests: string[];
    automationCandidates: string[];
    testStrategy: string;
  }>(result.content);

  if (!analysis) {
    return "The AI didn't return a parseable analysis. Try again, or try a different model.";
  }

  await prisma.ticket.create({
    data: {
      projectId: params.projectId,
      source: params.source,
      externalId: params.externalId,
      title: params.title,
      description: params.description,
      aiAnalysis: {
        functionalExplanation: analysis.functionalExplanation ?? "",
        backendImpact: analysis.backendImpact ?? "",
        frontendImpact: analysis.frontendImpact ?? "",
        apiImpact: analysis.apiImpact ?? "",
        dbImpact: analysis.dbImpact ?? "",
        smokeTests: asStringArray(analysis.smokeTests),
        sanityTests: asStringArray(analysis.sanityTests),
        regressionTests: asStringArray(analysis.regressionTests),
        exploratoryTests: asStringArray(analysis.exploratoryTests),
        testStrategy: analysis.testStrategy ?? "",
      },
      automationCandidates: asStringArray(analysis.automationCandidates),
    },
  });

  await notify(await getCurrentUserId(), "ticket_analyzed", `Analyzed ticket "${params.title}"`, "/tickets");
  revalidatePath("/tickets");
  return "OK";
}

export async function analyzeTicket(_prevState: string | undefined, formData: FormData) {
  const parsed = analyzeSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  return analyzeAndSaveTicket({
    orgId,
    projectId,
    title: parsed.data.title,
    description: parsed.data.description,
    source: TicketSource.MANUAL,
  });
}

const jiraFetchSchema = z.object({
  ticketKey: z
    .string()
    .min(1, "Enter a Jira ticket key, e.g. QA-123")
    .regex(/^[A-Za-z0-9]+-\d+$/, "Should look like QA-123"),
});

export async function fetchAndAnalyzeJiraTicket(_prevState: string | undefined, formData: FormData) {
  const parsed = jiraFetchSchema.safeParse({ ticketKey: formData.get("ticketKey") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const creds = await getJiraCredentials();
  if (!creds) return "Connect Jira in Settings → Integrations first.";

  let issue;
  try {
    issue = await fetchJiraIssue(creds, parsed.data.ticketKey);
  } catch (err) {
    return (err as Error).message;
  }

  const description = [
    issue.description,
    `\n(Fetched from Jira: ${issue.issueType}, status ${issue.status}${issue.priority ? `, priority ${issue.priority}` : ""})`,
  ]
    .filter(Boolean)
    .join("\n");

  return analyzeAndSaveTicket({
    orgId,
    projectId,
    title: `[${issue.key}] ${issue.summary}`,
    description: description || issue.summary,
    source: TicketSource.JIRA,
    externalId: issue.key,
  });
}

export async function deleteTicket(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.ticket.deleteMany({ where: { id, projectId } });
  revalidatePath("/tickets");
}
