"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle2, PlayCircle, Trash2, XCircle, MinusCircle, Ban } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { recordManualExecution, deleteRun } from "./actions";

interface TestCaseOption {
  id: string;
  title: string;
}

interface RunRow {
  id: string;
  type: string;
  status: string;
  createdAt: Date;
  results: {
    id: string;
    status: string;
    actualResult: string | null;
    testCase: { title: string } | null;
  }[];
}

const STATUS_CONFIG: Record<string, { icon: typeof CheckCircle2; variant: "success" | "destructive" | "secondary" | "warning" }> = {
  PASSED: { icon: CheckCircle2, variant: "success" },
  FAILED: { icon: XCircle, variant: "destructive" },
  SKIPPED: { icon: MinusCircle, variant: "secondary" },
  BLOCKED: { icon: Ban, variant: "warning" },
};

export function ExecutionClient({
  testCaseOptions,
  initialRuns,
}: {
  testCaseOptions: TestCaseOption[];
  initialRuns: RunRow[];
}) {
  const [error, formAction, isPending] = useActionState(recordManualExecution, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [testCaseId, setTestCaseId] = React.useState("");
  const [status, setStatus] = React.useState("PASSED");

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Execution recorded.");
      setTestCaseId("");
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleSubmit(formData: FormData) {
    formData.set("testCaseId", testCaseId);
    formData.set("status", status);
    formAction(formData);
  }

  function handleDelete(id: string) {
    startTransition(() => deleteRun(id));
  }

  const passCount = initialRuns.filter((r) => r.results.some((res) => res.status === "PASSED")).length;
  const failCount = initialRuns.filter((r) => r.results.some((res) => res.status === "FAILED")).length;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Execution Center</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Record manual test execution results. Automated runs are triggered from your own
            CI — this tracks and visualizes outcomes, it doesn&apos;t host execution infrastructure.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Runs</p>
            <p className="mt-1 text-2xl font-semibold">{initialRuns.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Passed</p>
            <p className="mt-1 text-2xl font-semibold text-success">{passCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Failed</p>
            <p className="mt-1 text-2xl font-semibold text-destructive">{failCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          {testCaseOptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No test cases yet — generate some in Test Case Studio first, then record their
              execution results here.
            </p>
          ) : (
            <form action={handleSubmit} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium">Test case</label>
                  <Select value={testCaseId} onValueChange={setTestCaseId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a test case…" />
                    </SelectTrigger>
                    <SelectContent>
                      {testCaseOptions.map((tc) => (
                        <SelectItem key={tc.id} value={tc.id}>
                          {tc.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium">Result</label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PASSED">Passed</SelectItem>
                      <SelectItem value="FAILED">Failed</SelectItem>
                      <SelectItem value="SKIPPED">Skipped</SelectItem>
                      <SelectItem value="BLOCKED">Blocked</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="actualResult" className="text-sm font-medium">
                  Notes (optional)
                </label>
                <textarea
                  id="actualResult"
                  name="actualResult"
                  rows={3}
                  placeholder="What actually happened…"
                  className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                />
              </div>
              <Button type="submit" variant="brand" className="self-start" disabled={isPending || !testCaseId}>
                {isPending ? "Recording…" : "Record Result"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Run History ({initialRuns.length})</h2>
        {initialRuns.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <PlayCircle className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No executions recorded yet.</p>
            </CardContent>
          </Card>
        ) : (
          initialRuns.map((run) => {
            const result = run.results[0];
            const config = STATUS_CONFIG[result?.status ?? ""] ?? STATUS_CONFIG.SKIPPED;
            const Icon = config.icon;
            return (
              <Card key={run.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <Icon className="size-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{result?.testCase?.title ?? "Unknown test case"}</p>
                      {result?.actualResult && (
                        <p className="text-xs text-muted-foreground">{result.actualResult}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {new Date(run.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={config.variant}>{result?.status}</Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={isDeleting}
                      onClick={() => handleDelete(run.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
