"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule, Priority, Severity, BugPushTarget } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { BUG_ANALYSIS_SYSTEM_PROMPT, buildBugAnalysisPrompt } from "@/lib/ai/prompts/bugs";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";
import {
  getJiraCredentials,
  getGithubCredentials,
  getAzureDevOpsCredentials,
  getZohoCredentials,
} from "@/app/(dashboard)/settings/integrations/actions";
import { createJiraIssue, linkJiraIssues } from "@/lib/integrations/jira";
import { findOrCreateJiraTicketRecord } from "@/lib/integrations/ticket-linking";
import { createGithubIssue } from "@/lib/integrations/github-issues";
import { createAzureWorkItem } from "@/lib/integrations/azure-devops";
import { createZohoBug } from "@/lib/integrations/zoho";

const draftSchema = z.object({
  rawNotes: z.string().min(15, "Add a bit more detail about what happened."),
});

const VALID_PRIORITIES = new Set(Object.values(Priority));
const VALID_SEVERITIES = new Set(Object.values(Severity));

export async function listBugs() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.bug.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } });
}

export async function draftBug(_prevState: string | undefined, formData: FormData) {
  const parsed = draftSchema.safeParse({ rawNotes: formData.get("rawNotes") });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, projectId, module: QAModule.BUGS });
  } catch (err) {
    return (err as Error).message;
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.BUGS, BUG_ANALYSIS_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildBugAnalysisPrompt(parsed.data.rawNotes) },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const draft = extractJson<{
    title: string;
    description: string;
    stepsToReproduce: string[];
    expectedResult: string;
    actualResult: string;
    severity: string;
    priority: string;
    rootCause: string;
  }>(result.content);

  if (!draft) {
    return "The AI didn't return a parseable bug report. Try again, or try a different model.";
  }

  await prisma.bug.create({
    data: {
      projectId,
      title: draft.title || "Untitled bug",
      description: draft.description ?? "",
      stepsToReproduce: draft.stepsToReproduce ?? [],
      expectedResult: draft.expectedResult ?? "",
      actualResult: draft.actualResult ?? "",
      rootCause: draft.rootCause ?? "",
      priority: VALID_PRIORITIES.has(draft.priority as Priority) ? (draft.priority as Priority) : Priority.MEDIUM,
      severity: VALID_SEVERITIES.has(draft.severity as Severity) ? (draft.severity as Severity) : Severity.MAJOR,
    },
  });

  await notify(await getCurrentUserId(), "bug_drafted", `Drafted bug "${draft.title || "Untitled bug"}"`, "/bugs");

  revalidatePath("/bugs");
  return "OK";
}

export async function deleteBug(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.bug.deleteMany({ where: { id, projectId } });
  revalidatePath("/bugs");
}

function buildJiraDescription(bug: {
  description: string | null;
  stepsToReproduce: unknown;
  expectedResult: string | null;
  actualResult: string | null;
  rootCause: string | null;
  severity: string;
  priority: string;
}): string {
  const steps = Array.isArray(bug.stepsToReproduce)
    ? (bug.stepsToReproduce as unknown[]).filter((s): s is string => typeof s === "string")
    : [];

  const parts = [
    bug.description,
    steps.length ? `Steps to reproduce:\n${steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}` : null,
    bug.expectedResult ? `Expected: ${bug.expectedResult}` : null,
    bug.actualResult ? `Actual: ${bug.actualResult}` : null,
    bug.rootCause ? `Suspected root cause: ${bug.rootCause}` : null,
    `Severity: ${bug.severity} | Priority: ${bug.priority}`,
    "\nFiled via QAgent.",
  ];

  return parts.filter(Boolean).join("\n\n");
}

export async function pushBugToJira(
  bugId: string,
  relatedTicketKey?: string,
): Promise<
  | { ok: true; key: string; issueTypeUsed: string; linkedTo?: string; linkedAsComment?: boolean }
  | { ok: false; error: string }
> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const bug = await prisma.bug.findFirst({ where: { id: bugId, projectId } });
  if (!bug) return { ok: false, error: "That bug no longer exists." };

  const creds = await getJiraCredentials(orgId);
  if (!creds) return { ok: false, error: "Connect Jira in Settings → Integrations first." };

  const trimmedTicketKey = relatedTicketKey?.trim();
  if (trimmedTicketKey && !/^[A-Za-z0-9]+-\d+$/.test(trimmedTicketKey)) {
    return { ok: false, error: "Enter a valid Jira ticket key, e.g. QA-123, or leave it blank." };
  }

  try {
    const issue = await createJiraIssue(creds, {
      projectKey: creds.defaultProjectKey ?? "",
      summary: bug.title,
      description: buildJiraDescription(bug),
    });

    let ticketRecordId: string | undefined;
    let linkedTo: string | undefined;
    let linkedAsComment: boolean | undefined;

    if (trimmedTicketKey) {
      try {
        const ticketRecord = await findOrCreateJiraTicketRecord({
          orgId,
          projectId,
          ticketKey: trimmedTicketKey,
        });
        ticketRecordId = ticketRecord.id;
        const linkResult = await linkJiraIssues(creds, issue.key, trimmedTicketKey);
        linkedTo = trimmedTicketKey;
        linkedAsComment = !linkResult.linked;
      } catch {
        // The bug issue itself was created successfully — a failed link shouldn't
        // roll that back, just surface that the link step didn't complete.
        linkedTo = undefined;
      }
    }

    await prisma.bug.update({
      where: { id: bug.id },
      data: {
        pushedTo: BugPushTarget.JIRA,
        externalId: issue.key,
        ...(ticketRecordId ? { ticketId: ticketRecordId } : {}),
      },
    });

    await notify(
      await getCurrentUserId(),
      "bug_pushed_jira",
      `Pushed "${bug.title}" to Jira as ${issue.key} (${issue.issueTypeUsed})${linkedTo ? `, linked to ${linkedTo}` : ""}`,
      "/bugs",
    );
    revalidatePath("/bugs");
    return { ok: true, key: issue.key, issueTypeUsed: issue.issueTypeUsed, linkedTo, linkedAsComment };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function pushBugToGithub(
  bugId: string,
): Promise<{ ok: true; number: number } | { ok: false; error: string }> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const bug = await prisma.bug.findFirst({ where: { id: bugId, projectId } });
  if (!bug) return { ok: false, error: "That bug no longer exists." };

  const creds = await getGithubCredentials(orgId);
  if (!creds) return { ok: false, error: "Connect GitHub in Settings → Integrations first." };

  try {
    const issue = await createGithubIssue(
      { repo: creds.repo, token: creds.token },
      { title: bug.title, body: buildJiraDescription(bug), labels: ["bug"] },
    );

    await prisma.bug.update({
      where: { id: bug.id },
      data: { pushedTo: BugPushTarget.GITHUB, externalId: `#${issue.number}` },
    });

    await notify(
      await getCurrentUserId(),
      "bug_pushed_github",
      `Pushed "${bug.title}" to GitHub as #${issue.number}`,
      "/bugs",
    );
    revalidatePath("/bugs");
    return { ok: true, number: issue.number };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function pushBugToAzureDevOps(
  bugId: string,
): Promise<{ ok: true; id: number; workItemTypeUsed: string } | { ok: false; error: string }> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const bug = await prisma.bug.findFirst({ where: { id: bugId, projectId } });
  if (!bug) return { ok: false, error: "That bug no longer exists." };

  const creds = await getAzureDevOpsCredentials(orgId);
  if (!creds) return { ok: false, error: "Connect Azure DevOps in Settings → Integrations first." };

  try {
    const workItem = await createAzureWorkItem(creds, { title: bug.title, description: buildJiraDescription(bug) });

    await prisma.bug.update({
      where: { id: bug.id },
      data: { pushedTo: BugPushTarget.AZURE, externalId: String(workItem.id) },
    });

    await notify(
      await getCurrentUserId(),
      "bug_pushed_azure",
      `Pushed "${bug.title}" to Azure DevOps as work item #${workItem.id} (${workItem.workItemTypeUsed})`,
      "/bugs",
    );
    revalidatePath("/bugs");
    return { ok: true, id: workItem.id, workItemTypeUsed: workItem.workItemTypeUsed };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

export async function pushBugToZoho(
  bugId: string,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const bug = await prisma.bug.findFirst({ where: { id: bugId, projectId } });
  if (!bug) return { ok: false, error: "That bug no longer exists." };

  const creds = await getZohoCredentials(orgId);
  if (!creds) return { ok: false, error: "Connect Zoho in Settings → Integrations first." };

  try {
    const zohoBug = await createZohoBug(creds, creds.projectId, {
      title: bug.title,
      description: buildJiraDescription(bug),
    });

    await prisma.bug.update({
      where: { id: bug.id },
      data: { pushedTo: BugPushTarget.ZOHO, externalId: zohoBug.id },
    });

    await notify(await getCurrentUserId(), "bug_pushed_zoho", `Pushed "${bug.title}" to Zoho as bug ${zohoBug.id}`, "/bugs");
    revalidatePath("/bugs");
    return { ok: true, id: zohoBug.id };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
