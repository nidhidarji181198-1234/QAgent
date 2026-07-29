"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { InspectorIssueStatus, CrawlStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId, getCurrentUserId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { notify } from "@/lib/notifications";
import { CRAWL_LIMITS } from "@/lib/inspector/safety";
import { runAutonomousCrawl } from "@/lib/inspector/crawler";
import { analyzeAndPersistIssue, approveIssueForOrg, type ApproveEdits } from "@/lib/inspector/analysis";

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
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.inspectedIssue.findMany({
    where: { sessionId, session: { projectId } },
    orderBy: { detectedAt: "desc" },
  });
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

  const result = await analyzeAndPersistIssue({
    orgId,
    projectId,
    sessionId: session.id,
    screenshotDataUri: parsed.data.screenshotDataUri,
    pageUrl: parsed.data.pageUrl,
    consoleLogs: parsed.data.consoleLogs,
    networkLogs: parsed.data.networkLogs,
  });

  if ("error" in result) return result.error;

  if (result.created.length > 0) {
    await notify(
      await getCurrentUserId(),
      "inspector_issues_detected",
      `AI Inspector found ${result.created.length} new issue(s) in "${session.title}"`,
      "/inspector",
    );
  }

  revalidatePath("/inspector");
  return `OK:${result.created.length}:${result.duplicateCount}`;
}

export async function approveIssue(issueId: string, edits?: ApproveEdits) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const userId = await getCurrentUserId();

  await approveIssueForOrg(issueId, orgId, projectId, userId, edits);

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
// Autonomous crawl
// ---------------------------------------------------------------------------

const startCrawlSchema = z.object({
  targetUrl: z.string().url("Enter a valid URL, including http(s)://"),
  loginUrl: z.string().url().optional().or(z.literal("")),
  loginEmail: z.string().optional(),
  loginPassword: z.string().optional(),
  maxPages: z.coerce.number().int().min(1).max(CRAWL_LIMITS.hardMaxPages).default(CRAWL_LIMITS.defaultMaxPages),
  interactive: z.boolean().default(false),
});

export async function startAutonomousInspection(_prevState: string | undefined, formData: FormData) {
  const interactive = formData.get("interactive") === "true";
  const acknowledged = formData.get("acknowledged") === "true";
  if (interactive && !acknowledged) {
    return "Please check the acknowledgment box to enable interactive mode.";
  }

  const parsed = startCrawlSchema.safeParse({
    targetUrl: formData.get("targetUrl"),
    loginUrl: formData.get("loginUrl") || "",
    loginEmail: formData.get("loginEmail") || undefined,
    loginPassword: formData.get("loginPassword") || undefined,
    maxPages: formData.get("maxPages") || undefined,
    interactive,
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  // Captured now, while we still have request context — the crawl itself runs detached and
  // has no access to cookies/auth() once this action returns.
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const userId = await getCurrentUserId();

  const session = await prisma.inspectionSession.create({
    data: {
      projectId,
      title: `Autonomous crawl — ${new URL(parsed.data.targetUrl).hostname}`,
      url: parsed.data.targetUrl,
      status: CrawlStatus.RUNNING,
      maxPages: parsed.data.maxPages,
      interactive: parsed.data.interactive,
    },
  });

  // Fire-and-forget: intentionally not awaited so this action returns immediately. The crawl
  // updates its own progress on the session row, polled by getInspectionProgress().
  void runAutonomousCrawl({
    sessionId: session.id,
    orgId,
    projectId,
    userId,
    targetUrl: parsed.data.targetUrl,
    loginUrl: parsed.data.loginUrl || undefined,
    loginEmail: parsed.data.loginEmail,
    loginPassword: parsed.data.loginPassword,
    interactive: parsed.data.interactive,
    maxPages: parsed.data.maxPages,
  }).catch(async (err: unknown) => {
    await prisma.inspectionSession.update({
      where: { id: session.id },
      data: { status: CrawlStatus.FAILED, errorMessage: (err as Error).message, endedAt: new Date() },
    });
  });

  revalidatePath("/inspector");
  return session.id;
}

export async function getInspectionProgress(sessionId: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const session = await prisma.inspectionSession.findFirst({
    where: { id: sessionId, projectId },
    select: { status: true, pagesVisited: true, maxPages: true, errorMessage: true },
  });
  if (!session) return null;
  const issueCount = await prisma.inspectedIssue.count({ where: { sessionId } });
  return { ...session, issueCount };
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
