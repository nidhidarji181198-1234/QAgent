import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ExecutionResultStatus, ExecutionType, RunStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { parseProjectIdFromToken, verifyToken } from "@/lib/execution/api-key";

const RESULT_TO_RUN_STATUS: Record<ExecutionResultStatus, RunStatus> = {
  PASSED: RunStatus.PASSED,
  FAILED: RunStatus.FAILED,
  SKIPPED: RunStatus.PARTIAL,
  BLOCKED: RunStatus.PARTIAL,
};

const reportSchema = z.object({
  automationScriptId: z.string().min(1),
  status: z.nativeEnum(ExecutionResultStatus),
  durationMs: z.number().int().nonnegative().optional(),
  logs: z.string().max(50_000).optional(),
});

/**
 * Webhook your CI pipeline calls after actually running Playwright — this
 * app never executes browsers itself. Auth is a bearer token generated in
 * Execution Center → Automated tab, scoped to one project.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return NextResponse.json({ error: "Missing Authorization: Bearer <token> header." }, { status: 401 });
  }

  const projectId = parseProjectIdFromToken(token);
  if (!projectId) {
    return NextResponse.json({ error: "Malformed token." }, { status: 401 });
  }

  const keyRecord = await prisma.executionApiKey.findUnique({ where: { projectId } });
  if (!keyRecord || !verifyToken(token, keyRecord.keyHash)) {
    return NextResponse.json({ error: "Invalid or revoked token." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid body." }, { status: 400 });
  }

  const script = await prisma.automationScript.findFirst({
    where: { id: parsed.data.automationScriptId, projectId },
  });
  if (!script) {
    return NextResponse.json(
      { error: "No automation script with that id in this project." },
      { status: 404 },
    );
  }

  const now = new Date();
  const run = await prisma.run.create({
    data: {
      projectId,
      automationScriptId: script.id,
      type: ExecutionType.AUTOMATED,
      status: RESULT_TO_RUN_STATUS[parsed.data.status],
      startedAt: now,
      finishedAt: now,
      logs: parsed.data.logs ?? null,
      results: {
        create: {
          testCaseId: script.testCaseId,
          status: parsed.data.status,
          durationMs: parsed.data.durationMs ?? null,
        },
      },
    },
  });

  return NextResponse.json({ ok: true, runId: run.id }, { status: 201 });
}
