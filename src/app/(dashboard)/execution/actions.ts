"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ExecutionResultStatus, ExecutionType, RunStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";
import { generateRawToken, hashToken } from "@/lib/execution/api-key";

export async function listAutomationScriptsForCi() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.automationScript.findMany({
    where: { projectId },
    select: { id: true, name: true, framework: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getExecutionApiKeyStatus() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  const key = await prisma.executionApiKey.findUnique({
    where: { projectId },
    select: { createdAt: true },
  });
  return { exists: !!key, createdAt: key?.createdAt ?? null, projectId };
}

/** Rotates (or creates) the project's execution API key. Returns the plaintext token exactly once. */
export async function generateExecutionApiKey(): Promise<string> {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const token = generateRawToken(projectId);
  await prisma.executionApiKey.upsert({
    where: { projectId },
    update: { keyHash: hashToken(token) },
    create: { projectId, keyHash: hashToken(token) },
  });

  revalidatePath("/execution");
  return token;
}

export async function listTestCasesForSelect() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.testCase.findMany({
    where: { projectId },
    select: { id: true, title: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function listRuns() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  return prisma.run.findMany({
    where: { projectId },
    include: { results: { include: { testCase: { select: { title: true } } } } },
    orderBy: { createdAt: "desc" },
  });
}

const RESULT_TO_RUN_STATUS: Record<ExecutionResultStatus, RunStatus> = {
  PASSED: RunStatus.PASSED,
  FAILED: RunStatus.FAILED,
  SKIPPED: RunStatus.PARTIAL,
  BLOCKED: RunStatus.PARTIAL,
};

const recordSchema = z.object({
  testCaseId: z.string().min(1, "Pick a test case."),
  status: z.nativeEnum(ExecutionResultStatus),
  actualResult: z.string().optional(),
});

export async function recordManualExecution(_prevState: string | undefined, formData: FormData) {
  const parsed = recordSchema.safeParse({
    testCaseId: formData.get("testCaseId"),
    status: formData.get("status"),
    actualResult: formData.get("actualResult") || undefined,
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const testCase = await prisma.testCase.findFirst({
    where: { id: parsed.data.testCaseId, projectId },
  });
  if (!testCase) return "That test case no longer exists.";

  const now = new Date();
  await prisma.run.create({
    data: {
      projectId,
      type: ExecutionType.MANUAL,
      status: RESULT_TO_RUN_STATUS[parsed.data.status],
      startedAt: now,
      finishedAt: now,
      results: {
        create: {
          testCaseId: testCase.id,
          status: parsed.data.status,
          actualResult: parsed.data.actualResult ?? null,
        },
      },
    },
  });

  revalidatePath("/execution");
  return "OK";
}

export async function deleteRun(id: string) {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);
  await prisma.run.deleteMany({ where: { id, projectId } });
  revalidatePath("/execution");
}
