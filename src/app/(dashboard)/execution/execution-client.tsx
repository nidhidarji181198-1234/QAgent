"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import {
  Ban,
  CheckCircle2,
  Copy,
  KeyRound,
  MinusCircle,
  PlayCircle,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { recordManualExecution, deleteRun, generateExecutionApiKey } from "./actions";

interface TestCaseOption {
  id: string;
  title: string;
}

interface AutomationScriptOption {
  id: string;
  name: string;
  framework: string;
}

interface RunRow {
  id: string;
  type: string;
  status: string;
  logs: string | null;
  createdAt: Date;
  results: {
    id: string;
    status: string;
    actualResult: string | null;
    durationMs: number | null;
    testCase: { title: string } | null;
  }[];
}

const STATUS_CONFIG: Record<string, { icon: typeof CheckCircle2; variant: "success" | "destructive" | "secondary" | "warning" }> = {
  PASSED: { icon: CheckCircle2, variant: "success" },
  FAILED: { icon: XCircle, variant: "destructive" },
  SKIPPED: { icon: MinusCircle, variant: "secondary" },
  BLOCKED: { icon: Ban, variant: "warning" },
};

function RunCard({ run, onDelete, isDeleting }: { run: RunRow; onDelete: (id: string) => void; isDeleting: boolean }) {
  const result = run.results[0];
  const config = STATUS_CONFIG[result?.status ?? ""] ?? STATUS_CONFIG.SKIPPED;
  const Icon = config.icon;
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <Icon className="size-5 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">{result?.testCase?.title ?? "Unknown test case"}</p>
            {result?.actualResult && <p className="text-xs text-muted-foreground">{result.actualResult}</p>}
            {result?.durationMs != null && (
              <p className="text-xs text-muted-foreground">{result.durationMs}ms</p>
            )}
            <p className="text-xs text-muted-foreground">{new Date(run.createdAt).toLocaleString()}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={config.variant}>{result?.status}</Badge>
          <Button
            variant="ghost"
            size="icon"
            disabled={isDeleting}
            onClick={() => onDelete(run.id)}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ManualTab({
  testCaseOptions,
  manualRuns,
  onDelete,
  isDeleting,
}: {
  testCaseOptions: TestCaseOption[];
  manualRuns: RunRow[];
  onDelete: (id: string) => void;
  isDeleting: boolean;
}) {
  const [error, formAction, isPending] = useActionState(recordManualExecution, undefined);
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

  return (
    <div className="flex flex-col gap-6">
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
        <h2 className="text-sm font-semibold">Manual Run History ({manualRuns.length})</h2>
        {manualRuns.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <PlayCircle className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No manual executions recorded yet.</p>
            </CardContent>
          </Card>
        ) : (
          manualRuns.map((run) => <RunCard key={run.id} run={run} onDelete={onDelete} isDeleting={isDeleting} />)
        )}
      </div>
    </div>
  );
}

function ciSnippet(scriptId: string, reportUrl: string) {
  return `- name: Run Playwright tests
  run: npx playwright test --reporter=json > results.json

- name: Report result to QAgent
  if: always()
  run: |
    STATUS=$([ "\${{ job.status }}" = "success" ] && echo "PASSED" || echo "FAILED")
    curl -sS -X POST "${reportUrl}" \\
      -H "Authorization: Bearer \${{ secrets.QA_CI_TOKEN }}" \\
      -H "Content-Type: application/json" \\
      -d "{\\"automationScriptId\\":\\"${scriptId}\\",\\"status\\":\\"$STATUS\\"}"`;
}

function AutomatedTab({
  scriptOptions,
  apiKeyExists,
  apiKeyCreatedAt,
  automatedRuns,
  onDelete,
  isDeleting,
}: {
  scriptOptions: AutomationScriptOption[];
  apiKeyExists: boolean;
  apiKeyCreatedAt: Date | null;
  automatedRuns: RunRow[];
  onDelete: (id: string) => void;
  isDeleting: boolean;
}) {
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [newToken, setNewToken] = React.useState<string | null>(null);
  const [scriptId, setScriptId] = React.useState(scriptOptions[0]?.id ?? "");
  const [reportUrl, setReportUrl] = React.useState("");

  React.useEffect(() => {
    setReportUrl(`${window.location.origin}/api/execution/report`);
  }, []);

  async function handleGenerate() {
    setIsGenerating(true);
    const token = await generateExecutionApiKey();
    setIsGenerating(false);
    setNewToken(token);
  }

  function copy(text: string) {
    navigator.clipboard.writeText(text);
    toast.success("Copied.");
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="border-dashed">
        <CardContent className="p-5 text-sm text-muted-foreground">
          This app doesn&apos;t run browsers itself — your CI (GitHub Actions, etc.) runs
          Playwright for real, then calls the webhook below to report the result. That keeps
          execution in your own infrastructure while results still show up here.
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">CI API Key</h2>
              <p className="text-xs text-muted-foreground">
                {apiKeyExists
                  ? `Active since ${new Date(apiKeyCreatedAt!).toLocaleDateString()}`
                  : "No key generated yet — CI can't report results until one exists."}
              </p>
            </div>
            <Button size="sm" variant={apiKeyExists ? "outline" : "brand"} disabled={isGenerating} onClick={handleGenerate} className="gap-1.5">
              {apiKeyExists ? <RefreshCw className="size-3.5" /> : <KeyRound className="size-3.5" />}
              {isGenerating ? "Generating…" : apiKeyExists ? "Rotate Key" : "Generate Key"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {scriptOptions.length > 0 && (
        <Card>
          <CardContent className="flex flex-col gap-3 p-5">
            <h2 className="text-sm font-semibold">CI Snippet</h2>
            <Select value={scriptId} onValueChange={setScriptId}>
              <SelectTrigger className="w-full sm:w-72">
                <SelectValue placeholder="Choose an automation script…" />
              </SelectTrigger>
              <SelectContent>
                {scriptOptions.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {scriptId && (
              <div className="relative">
                <Button
                  size="sm"
                  variant="secondary"
                  className="absolute right-2 top-2 gap-1.5"
                  onClick={() => copy(ciSnippet(scriptId, reportUrl))}
                >
                  <Copy className="size-3.5" />
                  Copy
                </Button>
                <pre className="overflow-auto rounded-lg bg-[#0d1117] p-4 text-xs leading-relaxed text-[#e6edf3]">
                  <code>{ciSnippet(scriptId, reportUrl)}</code>
                </pre>
              </div>
            )}
            <p className="text-[11px] text-muted-foreground">
              Add the token from &quot;Generate Key&quot; above as a{" "}
              <code className="rounded bg-muted px-1">QA_CI_TOKEN</code> secret in your CI
              provider — never paste it directly into a workflow file.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Automated Run History ({automatedRuns.length})</h2>
        {automatedRuns.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <PlayCircle className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No automated results reported yet — wire up the CI snippet above.
              </p>
            </CardContent>
          </Card>
        ) : (
          automatedRuns.map((run) => <RunCard key={run.id} run={run} onDelete={onDelete} isDeleting={isDeleting} />)
        )}
      </div>

      <Dialog open={!!newToken} onOpenChange={(open) => !open && setNewToken(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your CI token</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Copy this now — it won&apos;t be shown again. Store it as a secret in your CI
            provider (e.g. <code className="rounded bg-muted px-1">QA_CI_TOKEN</code> in GitHub
            Actions).
          </p>
          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted px-3 py-2">
            <code className="min-w-0 flex-1 break-all text-xs leading-relaxed">{newToken}</code>
            <Button size="icon" variant="ghost" className="shrink-0" onClick={() => newToken && copy(newToken)}>
              <Copy className="size-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button variant="brand" onClick={() => setNewToken(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ExecutionClient({
  testCaseOptions,
  scriptOptions,
  apiKeyExists,
  apiKeyCreatedAt,
  initialRuns,
}: {
  testCaseOptions: TestCaseOption[];
  scriptOptions: AutomationScriptOption[];
  apiKeyExists: boolean;
  apiKeyCreatedAt: Date | null;
  initialRuns: RunRow[];
}) {
  const [isDeleting, startTransition] = useTransition();

  function handleDelete(id: string) {
    startTransition(() => deleteRun(id));
  }

  const passCount = initialRuns.filter((r) => r.results.some((res) => res.status === "PASSED")).length;
  const failCount = initialRuns.filter((r) => r.results.some((res) => res.status === "FAILED")).length;
  const manualRuns = initialRuns.filter((r) => r.type === "MANUAL");
  const automatedRuns = initialRuns.filter((r) => r.type === "AUTOMATED");

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Execution Center</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Record manual results, or wire your CI to report automated ones — this app tracks
            and visualizes outcomes, it doesn&apos;t host execution infrastructure.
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

      <Tabs defaultValue="manual">
        <TabsList>
          <TabsTrigger value="manual">Manual</TabsTrigger>
          <TabsTrigger value="automated">Automated</TabsTrigger>
        </TabsList>
        <TabsContent value="manual">
          <ManualTab
            testCaseOptions={testCaseOptions}
            manualRuns={manualRuns}
            onDelete={handleDelete}
            isDeleting={isDeleting}
          />
        </TabsContent>
        <TabsContent value="automated">
          <AutomatedTab
            scriptOptions={scriptOptions}
            apiKeyExists={apiKeyExists}
            apiKeyCreatedAt={apiKeyCreatedAt}
            automatedRuns={automatedRuns}
            onDelete={handleDelete}
            isDeleting={isDeleting}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
