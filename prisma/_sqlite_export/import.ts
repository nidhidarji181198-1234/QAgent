/**
 * One-time import: reads the JSON snapshot produced by export.ts and writes every row into
 * the real (Postgres/Neon) database, using the app's normal Prisma client. Run this AFTER
 * `npx prisma db push` has created the tables on Neon.
 *
 * Inserts in FK-dependency order (parents before children). InspectedIssue's self-referencing
 * mergedIntoId is nulled out on first insert and patched in a second pass, since a row can
 * reference another row in the same batch that may not exist yet.
 */
import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();

function dates<T extends Record<string, unknown>>(rows: T[], fields: (keyof T)[]): T[] {
  return rows.map((row) => {
    const copy = { ...row };
    for (const field of fields) {
      if (copy[field] != null) copy[field] = new Date(copy[field] as string) as T[typeof field];
    }
    return copy;
  });
}

async function main() {
  const dumpPath = path.join(__dirname, "dump.json");
  const dump = JSON.parse(fs.readFileSync(dumpPath, "utf-8"));

  async function insert(model: string, rows: unknown[]) {
    if (rows.length === 0) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic model access by name
    await (prisma as any)[model].createMany({ data: rows });
    console.log(`${model}: inserted ${rows.length} row(s)`);
  }

  await insert("organization", dates(dump.organization, ["createdAt", "updatedAt"]));
  await insert("user", dates(dump.user, ["emailVerified", "createdAt", "updatedAt", "lockedUntil"]));
  await insert("account", dump.account);
  await insert("session", dates(dump.session, ["expires"]));
  await insert("verificationToken", dates(dump.verificationToken, ["expires"]));
  await insert(
    "userSession",
    dates(dump.userSession, ["createdAt", "lastActiveAt", "expiresAt", "revokedAt"]),
  );
  await insert("invite", dates(dump.invite, ["expiresAt", "acceptedAt", "createdAt"]));
  await insert("membership", dates(dump.membership, ["createdAt"]));
  await insert("project", dates(dump.project, ["createdAt", "updatedAt"]));
  await insert("executionApiKey", dates(dump.executionApiKey, ["createdAt"]));
  await insert("deadline", dates(dump.deadline, ["dueDate", "createdAt"]));
  await insert(
    "inspectionSession",
    dates(dump.inspectionSession, ["startedAt", "endedAt"]),
  );
  await insert("aIProviderConfig", dates(dump.aIProviderConfig, ["lastValidatedAt", "createdAt", "updatedAt"]));
  await insert("moduleAIAssignment", dump.moduleAIAssignment);
  await insert("requirement", dates(dump.requirement, ["createdAt", "updatedAt"]));
  await insert("ticket", dates(dump.ticket, ["createdAt", "updatedAt"]));
  await insert("testPlan", dates(dump.testPlan, ["createdAt", "updatedAt"]));
  await insert("testCase", dates(dump.testCase, ["jiraPushedAt", "createdAt", "updatedAt"]));
  await insert("automationScript", dates(dump.automationScript, ["createdAt", "updatedAt"]));
  await insert("run", dates(dump.run, ["startedAt", "finishedAt", "createdAt"]));
  await insert("executionResult", dump.executionResult);
  await insert("bug", dates(dump.bug, ["createdAt", "updatedAt"]));
  await insert("testDataSet", dates(dump.testDataSet, ["createdAt"]));
  await insert("report", dates(dump.report, ["generatedAt"]));
  await insert("prompt", dates(dump.prompt, ["createdAt", "updatedAt"]));
  await insert("template", dates(dump.template, ["createdAt", "updatedAt"]));
  await insert("lesson", dates(dump.lesson, ["createdAt"]));
  await insert("integration", dates(dump.integration, ["lastValidatedAt", "createdAt", "updatedAt"]));
  await insert("activityLog", dates(dump.activityLog, ["createdAt"]));
  await insert("notification", dates(dump.notification, ["createdAt"]));

  // Second pass: InspectedIssue, including the self-referencing mergedIntoId.
  const issuesWithoutMerge = dates(dump.inspectedIssue, ["detectedAt", "createdAt", "updatedAt"]).map(
    (issue: Record<string, unknown>) => ({ ...issue, mergedIntoId: null }),
  );
  await insert("inspectedIssue", issuesWithoutMerge);
  for (const issue of dump.inspectedIssue) {
    if (issue.mergedIntoId) {
      await prisma.inspectedIssue.update({
        where: { id: issue.id },
        data: { mergedIntoId: issue.mergedIntoId },
      });
    }
  }
  console.log(`inspectedIssue: patched ${dump.inspectedIssue.filter((i: { mergedIntoId: unknown }) => i.mergedIntoId).length} merge reference(s)`);

  console.log("\nImport complete.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
