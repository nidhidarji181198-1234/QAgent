import { QAModule, Priority, Severity, InspectorIssueStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { resolveModuleAI } from "@/lib/ai/ai-service";
import { getEffectiveSystemPrompt } from "@/lib/ai/prompt-resolver";
import { INSPECTOR_SYSTEM_PROMPT, buildInspectorPrompt } from "@/lib/ai/prompts/inspector";
import { extractJson } from "@/lib/ai/json";
import { notify } from "@/lib/notifications";

/**
 * Plain (non "use server") shared core used by both the Inspector Server Actions
 * (src/app/(dashboard)/inspector/actions.ts) and the autonomous crawler
 * (src/lib/inspector/crawler.ts). Kept out of actions.ts specifically to avoid a circular
 * import — actions.ts triggers the crawler, and the crawler calls back into this analysis
 * core, so this logic can't live inside the "use server" file itself.
 */

const VALID_PRIORITIES = new Set(Object.values(Priority));
const VALID_SEVERITIES = new Set(Object.values(Severity));
export const AUTO_APPROVE_CONFIDENCE_THRESHOLD = 90;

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

export type AnalyzeAndPersistResult =
  | { error: string }
  | { created: { id: string; confidenceScore: number }[]; duplicateCount: number };

export async function analyzeAndPersistIssue(params: {
  orgId: string;
  projectId: string;
  sessionId: string;
  screenshotDataUri: string;
  pageUrl?: string;
  consoleLogs?: string;
  networkLogs?: string;
  actionsLog?: string;
}): Promise<AnalyzeAndPersistResult> {
  const { orgId, projectId, sessionId } = params;

  let resolved;
  try {
    resolved = await resolveModuleAI({ orgId, projectId, module: QAModule.INSPECTOR });
  } catch (err) {
    return { error: (err as Error).message };
  }

  if (!resolved.adapter.capabilities.vision) {
    return {
      error: `${resolved.adapter.id} doesn't support image input. Assign a vision-capable model to the Inspector module in Settings → AI Providers.`,
    };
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
            pageUrl: params.pageUrl,
            consoleLogs: params.consoleLogs,
            networkLogs: params.networkLogs,
            actionsLog: params.actionsLog,
          }),
          images: [params.screenshotDataUri],
        },
      ],
    });
  } catch (err) {
    return { error: `AI request failed: ${(err as Error).message}` };
  }

  const parsedResult = extractJson<{ issues: AiIssue[] }>(result.content);
  if (!parsedResult) {
    return { error: "The AI didn't return a parseable result. Try again, or try a different model." };
  }

  if (parsedResult.issues.length === 0) {
    return { created: [], duplicateCount: 0 };
  }

  const existingDrafts = await prisma.inspectedIssue.findMany({
    where: { sessionId, status: InspectorIssueStatus.DRAFT },
    select: { id: true, category: true, title: true, occurrenceCount: true },
  });

  const created: { id: string; confidenceScore: number }[] = [];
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

    const confidenceScore = Math.max(0, Math.min(100, Math.round(issue.confidenceScore ?? 50)));
    const row = await prisma.inspectedIssue.create({
      data: {
        sessionId,
        category: issue.category,
        screenshotUrl: params.screenshotDataUri,
        consoleLogs: params.consoleLogs ?? null,
        networkLogs: params.networkLogs ?? null,
        pageUrl: params.pageUrl ?? null,
        actionsLog: params.actionsLog ?? undefined,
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
        confidenceScore,
      },
    });
    created.push({ id: row.id, confidenceScore });
  }

  return { created, duplicateCount };
}

export type ApproveEdits = { title?: string; description?: string; severity?: string; priority?: string };

/** Used by both the session-based approveIssue() Server Action and the crawler's auto-approve step. */
export async function approveIssueForOrg(
  issueId: string,
  orgId: string,
  projectId: string,
  userId: string,
  edits?: ApproveEdits,
) {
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

  await notify(userId, "inspector_issue_approved", `Approved "${title}" into Bug Center`, "/bugs");
}

/** Called by the crawler after persisting issues for a page — auto-approves high-confidence findings. */
export async function autoApproveHighConfidenceIssues(
  createdIssues: { id: string; confidenceScore: number }[],
  orgId: string,
  projectId: string,
  userId: string,
) {
  for (const issue of createdIssues) {
    if (issue.confidenceScore >= AUTO_APPROVE_CONFIDENCE_THRESHOLD) {
      await approveIssueForOrg(issue.id, orgId, projectId, userId);
    }
  }
}
