import { Bug, CheckCircle2, FlaskConical, Bot } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart } from "@/components/shared/bar-chart";
import { getReportData } from "./actions";

const PRIORITY_ORDER = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
const PRIORITY_COLOR: Record<string, string> = {
  CRITICAL: "bg-destructive",
  HIGH: "bg-warning",
  MEDIUM: "bg-primary",
  LOW: "bg-muted-foreground/40",
};

const SEVERITY_ORDER = ["BLOCKER", "CRITICAL", "MAJOR", "MINOR"] as const;
const SEVERITY_COLOR: Record<string, string> = {
  BLOCKER: "bg-destructive",
  CRITICAL: "bg-destructive",
  MAJOR: "bg-warning",
  MINOR: "bg-muted-foreground/40",
};

const EXECUTION_ORDER = ["PASSED", "FAILED", "SKIPPED", "BLOCKED"] as const;
const EXECUTION_COLOR: Record<string, string> = {
  PASSED: "bg-success",
  FAILED: "bg-destructive",
  SKIPPED: "bg-muted-foreground/40",
  BLOCKED: "bg-warning",
};

function toChartItems(
  order: readonly string[],
  counts: Record<string, number>,
  colors: Record<string, string>,
) {
  return order
    .filter((key) => counts[key] > 0)
    .map((key) => ({ label: key.charAt(0) + key.slice(1).toLowerCase(), value: counts[key], colorClassName: colors[key] }));
}

export default async function ReportsPage() {
  const data = await getReportData();

  const priorityItems = toChartItems(PRIORITY_ORDER, data.priorityCounts, PRIORITY_COLOR);
  const severityItems = toChartItems(SEVERITY_ORDER, data.severityCounts, SEVERITY_COLOR);
  const executionItems = toChartItems(EXECUTION_ORDER, data.executionCounts, EXECUTION_COLOR);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reporting Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live coverage, pass rate, and defect trends computed from your project data.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Test Cases</p>
              <p className="mt-1 text-2xl font-semibold">{data.totalTestCases}</p>
            </div>
            <FlaskConical className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Pass Rate</p>
              <p className="mt-1 text-2xl font-semibold">
                {data.passRate === null ? "—" : `${data.passRate}%`}
              </p>
            </div>
            <CheckCircle2 className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Automation Coverage</p>
              <p className="mt-1 text-2xl font-semibold">{data.automationCoverage}%</p>
            </div>
            <Bot className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Open Bugs</p>
              <p className="mt-1 text-2xl font-semibold">{data.openBugs}</p>
            </div>
            <Bug className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Test Cases by Priority</h2>
            {priorityItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">No test cases yet.</p>
            ) : (
              <BarChart items={priorityItems} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Bugs by Severity</h2>
            {severityItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">No bugs logged yet.</p>
            ) : (
              <BarChart items={severityItems} />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <h2 className="mb-4 text-sm font-semibold">Execution Results</h2>
          {executionItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">No executions recorded yet.</p>
          ) : (
            <BarChart items={executionItems} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
