import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { getCurrentProjectId } from "@/lib/auth/current-project";

export async function getReportData() {
  const orgId = await getCurrentOrgId();
  const projectId = await getCurrentProjectId(orgId);

  const [testCases, bugs, automationScripts, executionResults] = await Promise.all([
    prisma.testCase.findMany({ where: { projectId }, select: { id: true, priority: true } }),
    prisma.bug.findMany({ where: { projectId }, select: { severity: true, status: true } }),
    prisma.automationScript.findMany({ where: { projectId }, select: { testCaseId: true } }),
    prisma.executionResult.findMany({
      where: { run: { projectId } },
      select: { status: true },
    }),
  ]);

  const automatedTestCaseIds = new Set(automationScripts.map((s) => s.testCaseId).filter(Boolean));
  const automationCoverage =
    testCases.length === 0 ? 0 : Math.round((automatedTestCaseIds.size / testCases.length) * 100);

  const passCount = executionResults.filter((r) => r.status === "PASSED").length;
  const passRate =
    executionResults.length === 0 ? null : Math.round((passCount / executionResults.length) * 100);

  function countBy<T extends string>(items: T[]): Record<string, number> {
    return items.reduce<Record<string, number>>((acc, item) => {
      acc[item] = (acc[item] ?? 0) + 1;
      return acc;
    }, {});
  }

  return {
    totalTestCases: testCases.length,
    totalBugs: bugs.length,
    passRate,
    automationCoverage,
    priorityCounts: countBy(testCases.map((tc) => tc.priority)),
    severityCounts: countBy(bugs.map((b) => b.severity)),
    executionCounts: countBy(executionResults.map((r) => r.status)),
    openBugs: bugs.filter((b) => b.status === "OPEN" || b.status === "REOPENED").length,
  };
}
