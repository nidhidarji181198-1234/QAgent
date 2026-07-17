"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { DAILY_ASSISTANT_SYSTEM_PROMPT, buildDailyAssistantPrompt } from "@/lib/ai/prompts/daily-assistant";
import { extractJson } from "@/lib/ai/json";

export async function getDashboardStats() {
  const orgId = await getCurrentOrgId();

  let projectId: string;
  try {
    projectId = await getCurrentProjectId(orgId);
  } catch {
    return { hasProject: false as const };
  }

  const [testCaseCount, openBugs, automationScriptCount, executionResults] = await Promise.all([
    prisma.testCase.count({ where: { projectId } }),
    prisma.bug.count({ where: { projectId, status: { in: ["OPEN", "REOPENED"] } } }),
    prisma.automationScript.count({ where: { projectId } }),
    prisma.executionResult.findMany({ where: { run: { projectId } }, select: { status: true } }),
  ]);

  const passCount = executionResults.filter((r) => r.status === "PASSED").length;
  const passRate =
    executionResults.length === 0 ? null : Math.round((passCount / executionResults.length) * 100);

  return {
    hasProject: true as const,
    testCaseCount,
    passRate,
    openBugs,
    automationScriptCount,
  };
}

const SEVERITY_RANK: Record<string, number> = { BLOCKER: 0, CRITICAL: 1, MAJOR: 2, MINOR: 3 };

/** Real data only — every field here is derived from existing records, nothing fabricated. */
export async function getTodayAssistantData() {
  const orgId = await getCurrentOrgId();
  const userId = await getCurrentUserId();

  let projectId: string;
  try {
    projectId = await getCurrentProjectId(orgId);
  } catch {
    return { hasProject: false as const };
  }

  const now = new Date();
  const twoWeeksOut = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [
    assignedTickets,
    unassignedTickets,
    allTestCases,
    executedResults,
    pendingBugsRaw,
    failedRuns,
    deadlines,
  ] = await Promise.all([
    prisma.ticket.findMany({
      where: { projectId, assigneeId: userId },
      select: { id: true, title: true, source: true, externalId: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.ticket.findMany({
      where: { projectId, assigneeId: null },
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.testCase.findMany({ where: { projectId }, select: { id: true } }),
    prisma.executionResult.findMany({
      where: { run: { projectId } },
      select: { testCaseId: true },
    }),
    prisma.bug.findMany({
      where: { projectId, status: { in: ["OPEN", "IN_PROGRESS", "REOPENED"] } },
      select: { id: true, title: true, severity: true, priority: true },
    }),
    prisma.run.findMany({
      where: { projectId, type: "AUTOMATED", status: "FAILED" },
      include: { automationScript: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.deadline.findMany({
      where: { projectId, dueDate: { gte: now, lte: twoWeeksOut } },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  const executedIds = new Set(executedResults.map((r) => r.testCaseId).filter((id): id is string => !!id));
  const pendingTestCaseCount = allTestCases.filter((tc) => !executedIds.has(tc.id)).length;
  const testingProgress =
    allTestCases.length === 0 ? null : Math.round((executedIds.size / allTestCases.length) * 100);

  const pendingBugs = [...pendingBugsRaw]
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])
    .slice(0, 5);

  return {
    hasProject: true as const,
    assignedTickets,
    unassignedTickets,
    pendingTestCaseCount,
    testingProgress,
    pendingBugs,
    pendingBugsTotal: pendingBugsRaw.length,
    failedRuns: failedRuns.map((r) => ({
      id: r.id,
      scriptName: r.automationScript?.name ?? "Unknown script",
      createdAt: r.createdAt,
    })),
    deadlines,
  };
}

export async function assignTicketToMe(ticketId: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const userId = await getCurrentUserId();
  await prisma.ticket.updateMany({ where: { id: ticketId, projectId }, data: { assigneeId: userId } });
  revalidatePath("/dashboard");
}

const deadlineSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  dueDate: z.string().min(1, "Pick a date"),
});

export async function addDeadline(_prevState: string | undefined, formData: FormData) {
  const parsed = deadlineSchema.safeParse({
    title: formData.get("title"),
    dueDate: formData.get("dueDate"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  await prisma.deadline.create({
    data: { projectId, title: parsed.data.title, dueDate: new Date(parsed.data.dueDate) },
  });

  revalidatePath("/dashboard");
  return "OK";
}

export async function deleteDeadline(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.deadline.deleteMany({ where: { id, projectId } });
  revalidatePath("/dashboard");
}

/** Generated on demand (not on every page load) so it never runs an AI call without the user asking. */
export async function generateDailySuggestions(): Promise<
  { ok: true; suggestions: string[] } | { ok: false; error: string }
> {
  const orgId = await getCurrentOrgId();
  const data = await getTodayAssistantData();
  if (!data.hasProject) return { ok: false, error: "No project yet." };

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, module: QAModule.DAILY_ASSISTANT });
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.DAILY_ASSISTANT, DAILY_ASSISTANT_SYSTEM_PROMPT);

  const snapshot = {
    assignedTicketCount: data.assignedTickets.length,
    unassignedTicketTitles: data.unassignedTickets.map((t) => t.title),
    pendingTestCaseCount: data.pendingTestCaseCount,
    testingProgressPercent: data.testingProgress,
    openBugs: data.pendingBugs.map((b) => ({ title: b.title, severity: b.severity, priority: b.priority })),
    openBugTotal: data.pendingBugsTotal,
    failedAutomationScripts: data.failedRuns.map((r) => r.scriptName),
    upcomingDeadlines: data.deadlines.map((d) => ({ title: d.title, dueDate: d.dueDate })),
  };

  let result;
  try {
    result = await resolved.adapter.generate({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildDailyAssistantPrompt(snapshot) },
      ],
    });
  } catch (err) {
    return { ok: false, error: `AI request failed: ${(err as Error).message}` };
  }

  const parsed = extractJson<{ suggestions: string[] }>(result.content);
  if (!parsed?.suggestions?.length) {
    return { ok: false, error: "The AI didn't return parseable suggestions. Try again." };
  }

  return { ok: true, suggestions: parsed.suggestions };
}
