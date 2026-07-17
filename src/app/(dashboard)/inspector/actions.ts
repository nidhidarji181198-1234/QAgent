"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { QAModule, Priority, Severity, InspectorIssueStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { INSPECTOR_SYSTEM_PROMPT, buildInspectorPrompt } from "@/lib/ai/prompts/inspector";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

const VALID_PRIORITIES = new Set(Object.values(Priority));
const VALID_SEVERITIES = new Set(Object.values(Severity));

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export async function listSessions() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.inspectionSession.findMany({
    where: { projectId },
    orderBy: { startedAt: "desc" },
    include: { _count: { select: { issues: true } } },
  });
}

const createSessionSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  browser: z.string().optional(),
  os: z.string().optional(),
  resolution: z.string().optional(),
  url: z.string().optional(),
});

export async function createSession(_prevState: string | undefined, formData: FormData) {
  const parsed = createSessionSchema.safeParse({
    title: formData.get("title"),
    browser: formData.get("browser") || undefined,
    os: formData.get("os") || undefined,
    resolution: formData.get("resolution") || undefined,
    url: formData.get("url") || undefined,
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const session = await prisma.inspectionSession.create({
    data: { projectId, ...parsed.data },
  });

  revalidatePath("/inspector");
  return session.id;
}

export async function endSession(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.inspectionSession.updateMany({
    where: { id, projectId },
    data: { endedAt: new Date() },
  });
  revalidatePath("/inspector");
}

export async function deleteSession(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.inspectionSession.deleteMany({ where: { id, projectId } });
  revalidatePath("/inspector");
}

// ---------------------------------------------------------------------------
// Issues
// ---------------------------------------------------------------------------

export async function listIssues(sessionId: string) {
  return prisma.inspectedIssue.findMany({
    where: { sessionId },
    orderBy: { detectedAt: "desc" },
  });
}

interface AiIssue {
  category: string;
  title: string;
  description: string;
  expectedResult: string;
  actualResult: string;
  stepsToReproduce: string[];
  severity: string;
  priority: string;
  rootCause: string;
  developerNotes: string;
  regressionRisk: string;
  suggestedFix: string;
  confidenceScore: number;
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Simple, explainable duplicate heuristic: same session + same category + similar title. Not semantic/embedding-based. */
function isLikelyDuplicate(a: { category: string; title: string | null }, b: AiIssue): boolean {
  if (a.category.toLowerCase() !== b.category.toLowerCase()) return false;
  const normA = normalizeTitle(a.title ?? "");
  const normB = normalizeTitle(b.title);
  if (!normA || !normB) return false;
  const wordsA = new Set(normA.split(" "));
  const wordsB = new Set(normB.split(" "));
  const overlap = [...wordsA].filter((w) => wordsB.has(w)).length;
  const union = new Set([...wordsA, ...wordsB]).size;
  return union > 0 && overlap / union >= 0.6;
}

const captureSchema = z.object({
  sessionId: z.string().min(1),
  screenshotDataUri: z.string().min(1, "A screenshot is required."),
  pageUrl: z.string().optional(),
  consoleLogs: z.string().optional(),
  networkLogs: z.string().optional(),
});

export async function captureAndAnalyzeIssue(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string> {
  const parsed = captureSchema.safeParse({
    sessionId: formData.get("sessionId"),
    screenshotDataUri: formData.get("screenshotDataUri"),
    pageUrl: formData.get("pageUrl") || undefined,
    consoleLogs: formData.get("consoleLogs") || undefined,
    networkLogs: formData.get("networkLogs") || undefined,
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const session = await prisma.inspectionSession.findFirst({
    where: { id: parsed.data.sessionId, projectId },
  });
  if (!session) return "That inspection session no longer exists.";

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, projectId, module: QAModule.INSPECTOR });
  } catch (err) {
    return (err as Error).message;
  }

  if (!resolved.adapter.capabilities.vision) {
    return `${resolved.adapter.id} doesn't support image input. Assign a vision-capable model to the Inspector module in Settings → AI Providers.`;
  }

  const systemPrompt = await getEffectiveSystemPrompt(orgId, QAModule.INSPECTOR, INSPECTOR_SYSTEM_PROMPT);

  let result;
  try {
    result = await resolved.adapter.vision({
      model: resolved.model,
      temperature: resolved.temperature,
      maxTokens: resolved.maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: buildInspectorPrompt({
            pageUrl: parsed.data.pageUrl,
            consoleLogs: parsed.data.consoleLogs,
            networkLogs: parsed.data.networkLogs,
          }),
          images: [parsed.data.screenshotDataUri],
        },
      ],
    });
  } catch (err) {
    return `AI request failed: ${(err as Error).message}`;
  }

  const parsedResult = extractJson<{ issues: AiIssue[] }>(result.content);
  if (!parsedResult) {
    return "The AI didn't return a parseable result. Try again, or try a different model.";
  }

  if (parsedResult.issues.length === 0) {
    revalidatePath("/inspector");
    return "OK:0:0";
  }

  const existingDrafts = await prisma.inspectedIssue.findMany({
    where: { sessionId: session.id, status: InspectorIssueStatus.DRAFT },
    select: { id: true, category: true, title: true, occurrenceCount: true },
  });

  let createdCount = 0;
  let duplicateCount = 0;

  for (const issue of parsedResult.issues) {
    const duplicate = existingDrafts.find((d) => isLikelyDuplicate(d, issue));
    if (duplicate) {
      await prisma.inspectedIssue.update({
        where: { id: duplicate.id },
        data: { occurrenceCount: duplicate.occurrenceCount + 1, detectedAt: new Date() },
      });
      duplicateCount++;
      continue;
    }

    await prisma.inspectedIssue.create({
      data: {
        sessionId: session.id,
        category: issue.category,
        screenshotUrl: parsed.data.screenshotDataUri,
        consoleLogs: parsed.data.consoleLogs ?? null,
        networkLogs: parsed.data.networkLogs ?? null,
        pageUrl: parsed.data.pageUrl ?? null,
        title: issue.title,
        description: issue.description,
        expectedResult: issue.expectedResult,
        actualResult: issue.actualResult,
        stepsToReproduce: issue.stepsToReproduce ?? [],
        severity: VALID_SEVERITIES.has(issue.severity as Severity) ? (issue.severity as Severity) : Severity.MINOR,
        priority: VALID_PRIORITIES.has(issue.priority as Priority) ? (issue.priority as Priority) : Priority.MEDIUM,
        rootCause: issue.rootCause,
        developerNotes: issue.developerNotes,
        regressionRisk: issue.regressionRisk,
        suggestedFix: issue.suggestedFix,
        confidenceScore: Math.max(0, Math.min(100, Math.round(issue.confidenceScore ?? 50))),
      },
    });
    createdCount++;
  }

  if (createdCount > 0) {
    await notify(
      await getCurrentUserId(),
      "inspector_issues_detected",
      `AI Inspector found ${createdCount} new issue(s) in "${session.title}"`,
      "/inspector",
    );
  }

  revalidatePath("/inspector");
  return `OK:${createdCount}:${duplicateCount}`;
}

export async function approveIssue(
  issueId: string,
  edits?: { title?: string; description?: string; severity?: string; priority?: string },
) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const issue = await prisma.inspectedIssue.findFirst({
    where: { id: issueId, session: { projectId } },
  });
  if (!issue) return;

  const title = edits?.title ?? issue.title ?? "Untitled issue";
  const description = edits?.description ?? issue.description ?? "";
  const severity = VALID_SEVERITIES.has(edits?.severity as Severity)
    ? (edits!.severity as Severity)
    : (issue.severity ?? Severity.MINOR);
  const priority = VALID_PRIORITIES.has(edits?.priority as Priority)
    ? (edits!.priority as Priority)
    : (issue.priority ?? Priority.MEDIUM);

  const bug = await prisma.bug.create({
    data: {
      projectId,
      title,
      description,
      stepsToReproduce: issue.stepsToReproduce ?? [],
      expectedResult: issue.expectedResult,
      actualResult: issue.actualResult,
      severity,
      priority,
      rootCause: issue.rootCause,
      screenshotUrls: issue.screenshotUrl ? [issue.screenshotUrl] : [],
    },
  });

  await prisma.inspectedIssue.update({
    where: { id: issue.id },
    data: { status: InspectorIssueStatus.APPROVED, linkedBugId: bug.id },
  });

  await notify(await getCurrentUserId(), "inspector_issue_approved", `Approved "${title}" into Bug Center`, "/bugs");

  revalidatePath("/inspector");
  revalidatePath("/bugs");
}

export async function rejectIssue(issueId: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.inspectedIssue.updateMany({
    where: { id: issueId, session: { projectId } },
    data: { status: InspectorIssueStatus.REJECTED },
  });
  revalidatePath("/inspector");
}

export async function deleteIssue(issueId: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.inspectedIssue.deleteMany({ where: { id: issueId, session: { projectId } } });
  revalidatePath("/inspector");
}

export async function mergeIssues(sourceId: string, targetId: string) {
  if (sourceId === targetId) return;
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const [source, target] = await Promise.all([
    prisma.inspectedIssue.findFirst({ where: { id: sourceId, session: { projectId } } }),
    prisma.inspectedIssue.findFirst({ where: { id: targetId, session: { projectId } } }),
  ]);
  if (!source || !target) return;

  await prisma.$transaction([
    prisma.inspectedIssue.update({
      where: { id: target.id },
      data: { occurrenceCount: target.occurrenceCount + source.occurrenceCount },
    }),
    prisma.inspectedIssue.update({
      where: { id: source.id },
      data: { status: InspectorIssueStatus.MERGED, mergedIntoId: target.id },
    }),
  ]);

  revalidatePath("/inspector");
}

// ---------------------------------------------------------------------------
// Quality score — a deterministic heuristic computed from real, non-rejected
// issue counts/severities. Not an external "AI-verified" metric.
// ---------------------------------------------------------------------------

const SEVERITY_WEIGHT: Record<string, number> = { BLOCKER: 25, CRITICAL: 15, MAJOR: 8, MINOR: 3 };

function bucketFor(category: string): "ui" | "accessibility" | "performance" | "stability" | "responsiveness" {
  const c = category.toLowerCase();
  if (/accessib|contrast|alt text|label|keyboard/.test(c)) return "accessibility";
  if (/performance|slow|cpu|memory|jank|load/.test(c)) return "performance";
  if (/console|network|404|500|javascript|error|failed request/.test(c)) return "stability";
  if (/responsive|scroll|overflow/.test(c)) return "responsiveness";
  return "ui";
}

function scoreBucket(issues: { severity: string | null }[]): number {
  const deduction = issues.reduce((sum, i) => sum + (SEVERITY_WEIGHT[i.severity ?? "MINOR"] ?? 5), 0);
  return Math.max(0, 100 - deduction);
}

export async function getQualityScores() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const issues = await prisma.inspectedIssue.findMany({
    where: {
      session: { projectId },
      status: { in: [InspectorIssueStatus.DRAFT, InspectorIssueStatus.APPROVED] },
    },
    select: { category: true, severity: true },
  });

  const buckets = { ui: [], accessibility: [], performance: [], stability: [], responsiveness: [] } as Record<
    string,
    { severity: string | null }[]
  >;
  for (const issue of issues) {
    buckets[bucketFor(issue.category)].push({ severity: issue.severity });
  }

  const scores = {
    ui: scoreBucket(buckets.ui),
    accessibility: scoreBucket(buckets.accessibility),
    performance: scoreBucket(buckets.performance),
    stability: scoreBucket(buckets.stability),
    responsiveness: scoreBucket(buckets.responsiveness),
  };

  const overall = Math.round(
    (scores.ui + scores.accessibility + scores.performance + scores.stability + scores.responsiveness) / 5,
  );

  return { ...scores, overall, totalIssues: issues.length };
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export async function exportSessionMarkdown(sessionId: string): Promise<string> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const session = await prisma.inspectionSession.findFirst({ where: { id: sessionId, projectId } });
  if (!session) return "";

  const issues = await prisma.inspectedIssue.findMany({
    where: { sessionId, status: { not: InspectorIssueStatus.MERGED } },
    orderBy: { detectedAt: "asc" },
  });

  const lines = [
    `# Inspection Report — ${session.title}`,
    "",
    `- Started: ${session.startedAt.toISOString()}`,
    session.endedAt ? `- Ended: ${session.endedAt.toISOString()}` : null,
    session.browser ? `- Browser: ${session.browser}` : null,
    session.os ? `- OS: ${session.os}` : null,
    session.resolution ? `- Resolution: ${session.resolution}` : null,
    session.url ? `- URL: ${session.url}` : null,
    "",
    `## Issues (${issues.length})`,
    "",
  ].filter((l): l is string => l !== null);

  for (const issue of issues) {
    const issueLines = [
      `### ${issue.title ?? "Untitled"} — ${issue.severity ?? "N/A"} / ${issue.priority ?? "N/A"} (${issue.status})`,
      `- Category: ${issue.category}`,
      `- Confidence: ${issue.confidenceScore ?? "N/A"}%`,
      `- Occurrences: ${issue.occurrenceCount}`,
      issue.pageUrl ? `- URL: ${issue.pageUrl}` : null,
      "",
      issue.description ?? "",
      "",
      issue.actualResult ? `**Actual:** ${issue.actualResult}` : null,
      issue.expectedResult ? `**Expected:** ${issue.expectedResult}` : null,
      issue.rootCause ? `**Root cause:** ${issue.rootCause}` : null,
      issue.suggestedFix ? `**Suggested fix:** ${issue.suggestedFix}` : null,
      "",
      "---",
      "",
    ].filter((l): l is string => l !== null);
    lines.push(...issueLines);
  }

  return lines.join("\n");
}
