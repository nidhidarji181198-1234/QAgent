"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  ChevronDown,
  Download,
  GitMerge,
  Loader2,
  Plus,
  ScanEye,
  Sparkles,
  Square,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
  createSession,
  endSession,
  deleteSession,
  listIssues,
  captureAndAnalyzeIssue,
  approveIssue,
  rejectIssue,
  deleteIssue,
  mergeIssues,
  exportSessionMarkdown,
  startAutonomousInspection,
  getInspectionProgress,
} from "./actions";

interface SessionRow {
  id: string;
  title: string;
  browser: string | null;
  os: string | null;
  resolution: string | null;
  url: string | null;
  startedAt: Date;
  endedAt: Date | null;
  status?: string;
  pagesVisited?: number;
  maxPages?: number | null;
  interactive?: boolean;
  errorMessage?: string | null;
  _count: { issues: number };
}

interface IssueRow {
  id: string;
  category: string;
  screenshotUrl: string | null;
  consoleLogs: string | null;
  networkLogs: string | null;
  pageUrl: string | null;
  detectedAt: Date;
  title: string | null;
  description: string | null;
  expectedResult: string | null;
  actualResult: string | null;
  stepsToReproduce: unknown;
  severity: string | null;
  priority: string | null;
  rootCause: string | null;
  developerNotes: string | null;
  regressionRisk: string | null;
  suggestedFix: string | null;
  confidenceScore: number | null;
  status: string;
  occurrenceCount: number;
}

interface QualityScores {
  ui: number;
  accessibility: number;
  performance: number;
  stability: number;
  responsiveness: number;
  overall: number;
  totalIssues: number;
}

const SEVERITY_VARIANT: Record<string, "destructive" | "warning" | "secondary"> = {
  BLOCKER: "destructive",
  CRITICAL: "destructive",
  MAJOR: "warning",
  MINOR: "secondary",
};

// Fixed locale + options so server-rendered HTML matches client hydration regardless of
// the server process's or browser's default locale (avoids a hydration mismatch).
function formatTime(date: Date | string) {
  return new Date(date).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function confidenceLevel(score: number | null) {
  if (score === null) return { label: "Unknown", variant: "secondary" as const };
  if (score >= 90) return { label: "High", variant: "success" as const };
  if (score >= 70) return { label: "Medium", variant: "warning" as const };
  return { label: "Low", variant: "secondary" as const };
}

function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function NewSessionForm({ onCreated }: { onCreated: (id: string) => void }) {
  const [error, formAction, isPending] = useActionState(createSession, undefined);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (!error) return;
    if (error.includes(" ")) {
      // validation messages always contain spaces (e.g. "Title is required"); cuids never do
      toast.error(error);
    } else {
      onCreated(error);
      formRef.current?.reset();
      toast.success("Inspection session started.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  return (
    <form
      ref={formRef}
      action={(fd) => {
        if (typeof window !== "undefined") {
          const ua = navigator.userAgent;
          fd.set("browser", ua.split(" ").slice(-2).join(" "));
          const osMatch = ua.match(/\(([^)]+)\)/);
          fd.set("os", osMatch?.[1]?.split(";")[0]?.trim() ?? "");
          fd.set("resolution", `${window.screen.width}x${window.screen.height}`);
        }
        formAction(fd);
      }}
      className="flex items-end gap-2"
    >
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="session-title">New session title</Label>
        <Input id="session-title" name="title" placeholder="e.g. Checkout flow manual pass" required />
      </div>
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="session-url">Page URL (optional)</Label>
        <Input id="session-url" name="url" placeholder="https://…" />
      </div>
      <Button type="submit" variant="brand" className="gap-1.5" disabled={isPending}>
        <Plus className="size-4" />
        {isPending ? "Starting…" : "Start Inspection"}
      </Button>
    </form>
  );
}

function CaptureForm({ sessionId, onCaptured }: { sessionId: string; onCaptured: () => void }) {
  const [error, formAction, isPending] = useActionState(captureAndAnalyzeIssue, undefined);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [dataUri, setDataUri] = React.useState<string>("");
  const formRef = React.useRef<HTMLFormElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!error) return;
    if (error.startsWith("OK:")) {
      const [, created, dup] = error.split(":");
      if (Number(created) > 0) toast.success(`AI detected ${created} new issue(s).`);
      else if (Number(dup) > 0) toast.success(`Matched ${dup} existing issue(s) — occurrence count updated.`);
      else toast.success("No issues detected — looks clean.");
      formRef.current?.reset();
      setPreview(null);
      setDataUri("");
      onCaptured();
    } else {
      toast.error(error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const uri = await readFileAsDataUri(file);
    setDataUri(uri);
    setPreview(uri);
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="screenshotDataUri" value={dataUri} />

      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          className="gap-1.5"
          onClick={() => fileRef.current?.click()}
        >
          <Camera className="size-4" />
          Upload Screenshot
        </Button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
        {preview && (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- base64 data URI, next/image can't optimize this */}
            <img src={preview} alt="preview" className="h-14 w-24 rounded-md border border-border object-cover" />
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setDataUri("");
              }}
              className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-destructive text-white"
            >
              <X className="size-2.5" />
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Input name="pageUrl" placeholder="Page URL (optional)" className="text-xs" />
      </div>
      <textarea
        name="consoleLogs"
        placeholder="Paste console logs (optional)…"
        rows={2}
        className="rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <textarea
        name="networkLogs"
        placeholder="Paste network logs (optional)…"
        rows={2}
        className="rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      />

      <Button type="submit" variant="brand" className="gap-1.5 self-start" disabled={isPending || !dataUri}>
        <Sparkles className="size-4" />
        {isPending ? "Analyzing…" : "Analyze Screenshot"}
      </Button>
    </form>
  );
}

function AutonomousInspectionForm({ onStarted }: { onStarted: (sessionId: string) => void }) {
  const [error, formAction, isPending] = useActionState(startAutonomousInspection, undefined);
  const [showLogin, setShowLogin] = React.useState(false);
  const [interactive, setInteractive] = React.useState(false);
  const [acknowledged, setAcknowledged] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (!error) return;
    if (error.includes(" ")) {
      toast.error(error);
    } else {
      onStarted(error);
      formRef.current?.reset();
      setInteractive(false);
      setAcknowledged(false);
      toast.success("Autonomous inspection started — crawling in the background.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="interactive" value={interactive ? "true" : "false"} />
      <input type="hidden" name="acknowledged" value={acknowledged ? "true" : "false"} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="targetUrl">Target URL</Label>
        <Input id="targetUrl" name="targetUrl" placeholder="https://your-app.com" required />
      </div>

      <button
        type="button"
        onClick={() => setShowLogin((v) => !v)}
        className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-primary"
      >
        <ChevronDown className={cn("size-3 transition-transform", showLogin && "rotate-180")} />
        {showLogin ? "Hide" : "Add"} login credentials (if the URL requires sign-in)
      </button>

      {showLogin && (
        <div className="grid gap-2 rounded-lg border border-dashed border-border p-3 sm:grid-cols-3">
          <Input name="loginUrl" placeholder="Login page URL" className="text-xs" />
          <Input name="loginEmail" placeholder="Email" className="text-xs" />
          <Input name="loginPassword" type="password" placeholder="Password" className="text-xs" />
          <p className="col-span-full text-[11px] text-muted-foreground">
            Used once to sign in before crawling — never stored.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="maxPages">Max pages</Label>
          <Input id="maxPages" name="maxPages" type="number" min={1} max={25} defaultValue={10} className="w-24" />
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="interactive"
            checked={interactive}
            onCheckedChange={(v) => {
              setInteractive(v);
              if (!v) setAcknowledged(false);
            }}
          />
          <Label htmlFor="interactive" className="font-normal">
            Interactive mode (click buttons, fill forms)
          </Label>
        </div>
      </div>

      {interactive && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
          <div className="flex flex-col gap-1.5">
            <p>
              Interactive mode clicks buttons and fills forms automatically. It skips anything
              that looks destructive (delete/cancel/etc.), but only ever point this at a
              non-production/staging URL.
            </p>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
              />
              I understand and will only use a non-production URL.
            </label>
          </div>
        </div>
      )}

      {error && error.includes(" ") && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" variant="brand" className="gap-1.5 self-start" disabled={isPending}>
        <Bot className="size-4" />
        {isPending ? "Starting…" : "Start Autonomous Inspection"}
      </Button>
    </form>
  );
}

function CrawlProgressBanner({ session }: { session: SessionRow }) {
  const [progress, setProgress] = React.useState<{
    status: string;
    pagesVisited: number;
    maxPages: number | null;
    issueCount: number;
    errorMessage: string | null;
  } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      const result = await getInspectionProgress(session.id);
      if (cancelled || !result) return;
      setProgress(result);
      if (result.status === "RUNNING" || result.status === "PENDING") {
        timer = setTimeout(poll, 3000);
      }
    }
    poll();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [session.id]);

  if (!progress) return null;

  if (progress.status === "COMPLETED") {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
        <CheckCircle2 className="size-4" />
        Crawl complete — visited {progress.pagesVisited} page(s), found {progress.issueCount} issue(s).
      </div>
    );
  }

  if (progress.status === "FAILED") {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
        <XCircle className="size-4" />
        Crawl failed{progress.errorMessage ? `: ${progress.errorMessage}` : "."}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm">
      <Loader2 className="size-4 animate-spin text-primary" />
      Crawling… {progress.pagesVisited}/{progress.maxPages ?? "?"} pages visited, {progress.issueCount} issue(s)
      found so far.
    </div>
  );
}

function IssueDetail({
  issue,
  allIssues,
  onApprove,
  onReject,
  onDelete,
  onMerge,
}: {
  issue: IssueRow;
  allIssues: IssueRow[];
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  onMerge: (sourceId: string, targetId: string) => void;
}) {
  const steps = Array.isArray(issue.stepsToReproduce)
    ? (issue.stepsToReproduce as unknown[]).filter((s): s is string => typeof s === "string")
    : [];
  const [mergeTarget, setMergeTarget] = React.useState("");
  const mergeCandidates = allIssues.filter((i) => i.id !== issue.id && i.status === "DRAFT");

  return (
    <div className="flex flex-col gap-4 border-t border-border p-4">
      {issue.screenshotUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- base64 data URI, next/image can't optimize this
        <img src={issue.screenshotUrl} alt={issue.title ?? "evidence"} className="max-h-64 w-full rounded-lg border border-border object-contain" />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {issue.expectedResult && (
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <p className="text-xs font-semibold text-muted-foreground">Expected</p>
            <p className="text-sm">{issue.expectedResult}</p>
          </div>
        )}
        {issue.actualResult && (
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <p className="text-xs font-semibold text-muted-foreground">Actual</p>
            <p className="text-sm">{issue.actualResult}</p>
          </div>
        )}
      </div>

      {steps.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Steps to Reproduce</p>
          <ol className="mt-1 flex flex-col gap-1 text-sm">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted-foreground">{i + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {issue.rootCause && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Root Cause</p>
            <p className="text-sm">{issue.rootCause}</p>
          </div>
        )}
        {issue.suggestedFix && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suggested Fix</p>
            <p className="text-sm">{issue.suggestedFix}</p>
          </div>
        )}
        {issue.developerNotes && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Developer Notes</p>
            <p className="text-sm">{issue.developerNotes}</p>
          </div>
        )}
        {issue.regressionRisk && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Regression Risk</p>
            <p className="text-sm">{issue.regressionRisk}</p>
          </div>
        )}
      </div>

      {(issue.consoleLogs || issue.networkLogs) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {issue.consoleLogs && (
            <pre className="max-h-32 overflow-auto rounded-lg bg-[#0d1117] p-3 text-[11px] text-[#e6edf3]">
              {issue.consoleLogs}
            </pre>
          )}
          {issue.networkLogs && (
            <pre className="max-h-32 overflow-auto rounded-lg bg-[#0d1117] p-3 text-[11px] text-[#e6edf3]">
              {issue.networkLogs}
            </pre>
          )}
        </div>
      )}

      {issue.status === "DRAFT" && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Button size="sm" variant="brand" className="gap-1.5" onClick={() => onApprove(issue.id)}>
            <CheckCircle2 className="size-3.5" />
            Approve → Bug Center
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onReject(issue.id)}>
            <XCircle className="size-3.5" />
            False Positive
          </Button>
          <Button size="sm" variant="ghost" className="gap-1.5 text-destructive" onClick={() => onDelete(issue.id)}>
            <Trash2 className="size-3.5" />
            Delete
          </Button>
          {mergeCandidates.length > 0 && (
            <div className="ml-auto flex items-center gap-1.5">
              <Select value={mergeTarget} onValueChange={setMergeTarget}>
                <SelectTrigger className="h-8 w-48 text-xs">
                  <SelectValue placeholder="Merge into…" />
                </SelectTrigger>
                <SelectContent>
                  {mergeCandidates.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={!mergeTarget}
                onClick={() => onMerge(issue.id, mergeTarget)}
              >
                <GitMerge className="size-3.5" />
                Merge
              </Button>
            </div>
          )}
        </div>
      )}
      {issue.status === "APPROVED" && (
        <Badge variant="success" className="w-fit gap-1">
          <CheckCircle2 className="size-3" />
          Approved — now in Bug Center
        </Badge>
      )}
      {issue.status === "REJECTED" && <Badge variant="secondary" className="w-fit">Marked false positive</Badge>}
      {issue.status === "MERGED" && <Badge variant="secondary" className="w-fit">Merged into another issue</Badge>}
    </div>
  );
}

export function InspectorClient({
  initialSessions,
  qualityScores,
}: {
  initialSessions: SessionRow[];
  qualityScores: QualityScores;
}) {
  const [sessions, setSessions] = React.useState(initialSessions);
  const [selectedSessionId, setSelectedSessionId] = React.useState<string | null>(initialSessions[0]?.id ?? null);
  const [issues, setIssues] = React.useState<IssueRow[]>([]);
  const [openIssueId, setOpenIssueId] = React.useState<string | null>(null);
  const [confidenceFilter, setConfidenceFilter] = React.useState(false);
  const [, startTransition] = useTransition();

  const refreshIssues = React.useCallback(async (sessionId: string) => {
    const rows = await listIssues(sessionId);
    setIssues(rows as unknown as IssueRow[]);
  }, []);

  React.useEffect(() => {
    if (selectedSessionId) refreshIssues(selectedSessionId);
    else setIssues([]);
  }, [selectedSessionId, refreshIssues]);

  const selectedSession = sessions.find((s) => s.id === selectedSessionId) ?? null;

  function handleSessionCreated(id: string) {
    setSessions((prev) => [
      { id, title: "New session", browser: null, os: null, resolution: null, url: null, startedAt: new Date(), endedAt: null, _count: { issues: 0 } },
      ...prev,
    ]);
    setSelectedSessionId(id);
    // page revalidation will refresh full session data on next server render
    window.location.reload();
  }

  function handleEndSession(id: string) {
    startTransition(async () => {
      await endSession(id);
      window.location.reload();
    });
  }

  function handleDeleteSession(id: string) {
    startTransition(async () => {
      await deleteSession(id);
      window.location.reload();
    });
  }

  function handleApprove(id: string) {
    startTransition(async () => {
      await approveIssue(id);
      toast.success("Approved — now a real bug in Bug Center.");
      if (selectedSessionId) refreshIssues(selectedSessionId);
    });
  }

  function handleReject(id: string) {
    startTransition(async () => {
      await rejectIssue(id);
      if (selectedSessionId) refreshIssues(selectedSessionId);
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteIssue(id);
      if (selectedSessionId) refreshIssues(selectedSessionId);
    });
  }

  function handleMerge(sourceId: string, targetId: string) {
    startTransition(async () => {
      await mergeIssues(sourceId, targetId);
      toast.success("Merged.");
      if (selectedSessionId) refreshIssues(selectedSessionId);
    });
  }

  async function handleExport() {
    if (!selectedSessionId) return;
    const markdown = await exportSessionMarkdown(selectedSessionId);
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inspection-report-${selectedSessionId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleIssues = confidenceFilter
    ? issues.filter((i) => (i.confidenceScore ?? 0) > 90)
    : issues;
  const draftIssues = visibleIssues.filter((i) => i.status === "DRAFT");
  const timeline = [...issues].sort((a, b) => new Date(a.detectedAt).getTime() - new Date(b.detectedAt).getTime());

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI QA Inspector</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a screenshot manually, or point it at a URL and let it crawl autonomously —
            either way, AI drafts reviewable issues. Approve one and it becomes a real bug in
            Bug Center, unchanged.
          </p>
        </div>
        <Badge variant="secondary">v2 · manual + autonomous</Badge>
      </div>

      {/* Quality Score */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {([
          ["Overall", qualityScores.overall],
          ["UI", qualityScores.ui],
          ["Accessibility", qualityScores.accessibility],
          ["Performance", qualityScores.performance],
          ["Stability", qualityScores.stability],
          ["Responsive", qualityScores.responsiveness],
        ] as [string, number][]).map(([label, score]) => (
          <Card key={label}>
            <CardContent className="p-3 text-center">
              <p className="text-[11px] text-muted-foreground">{label}</p>
              <p
                className={cn(
                  "text-xl font-semibold",
                  score >= 80 ? "text-success" : score >= 50 ? "text-warning" : "text-destructive",
                )}
              >
                {score}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Autonomous Inspection */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <div>
            <h2 className="text-sm font-semibold">Autonomous Inspection</h2>
            <p className="text-xs text-muted-foreground">
              Give it a URL — it drives a real browser itself, crawls every reachable page, and
              logs functional/UI/backend bugs it finds. Issues still land as drafts for review.
            </p>
          </div>
          <AutonomousInspectionForm onStarted={handleSessionCreated} />
        </CardContent>
      </Card>

      {/* Sessions */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold">Inspection Sessions</h2>
          <NewSessionForm onCreated={handleSessionCreated} />

          {sessions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSessionId(s.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors",
                    selectedSessionId === s.id
                      ? "border-primary bg-accent"
                      : "border-border hover:bg-accent/50",
                  )}
                >
                  {s.maxPages != null ? <Bot className="size-3.5" /> : <ScanEye className="size-3.5" />}
                  {s.title}
                  <Badge variant="secondary">{s._count.issues}</Badge>
                  {!s.endedAt && <span className="size-1.5 rounded-full bg-success" />}
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedSession && (
        <>
          {selectedSession.maxPages != null && <CrawlProgressBanner session={selectedSession} />}

          {/* Capture */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Capture Evidence — {selectedSession.title}
                </h2>
                <div className="flex items-center gap-1.5">
                  {!selectedSession.endedAt && (
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => handleEndSession(selectedSession.id)}>
                      <Square className="size-3" />
                      End Session
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={handleExport}>
                    <Download className="size-3.5" />
                    Export Markdown
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => handleDeleteSession(selectedSession.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
              <CaptureForm sessionId={selectedSession.id} onCaptured={() => refreshIssues(selectedSession.id)} />
            </CardContent>
          </Card>

          {/* Live Bug Panel */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Live Bug Panel ({draftIssues.length} draft)</h2>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Confidence &gt; 90%</span>
                  <Switch checked={confidenceFilter} onCheckedChange={setConfidenceFilter} />
                </div>
              </div>

              {visibleIssues.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
                  <AlertTriangle className="size-6 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    No issues yet — upload a screenshot above to analyze one.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {visibleIssues.map((issue) => {
                    const conf = confidenceLevel(issue.confidenceScore);
                    return (
                      <Card key={issue.id} className="overflow-hidden py-0" id={`issue-${issue.id}`}>
                        <Collapsible open={openIssueId === issue.id} onOpenChange={(o) => setOpenIssueId(o ? issue.id : null)}>
                          <div className="flex items-center gap-2 px-4 py-3">
                            <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                              <ChevronDown
                                className={cn(
                                  "size-4 shrink-0 text-muted-foreground transition-transform",
                                  openIssueId === issue.id && "rotate-180",
                                )}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium">{issue.title}</p>
                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  <Badge variant="outline">{issue.category}</Badge>
                                  {issue.occurrenceCount > 1 && (
                                    <Badge variant="secondary">×{issue.occurrenceCount}</Badge>
                                  )}
                                  <span className="text-[11px] text-muted-foreground">
                                    {formatTime(issue.detectedAt)}
                                  </span>
                                </div>
                              </div>
                            </CollapsibleTrigger>
                            <Badge variant={SEVERITY_VARIANT[issue.severity ?? ""] ?? "secondary"}>
                              {issue.severity}
                            </Badge>
                            <Badge variant={conf.variant}>{issue.confidenceScore}%</Badge>
                            {issue.status !== "DRAFT" && (
                              <Badge variant="secondary">{issue.status}</Badge>
                            )}
                          </div>
                          <CollapsibleContent>
                            <IssueDetail
                              issue={issue}
                              allIssues={issues}
                              onApprove={handleApprove}
                              onReject={handleReject}
                              onDelete={handleDelete}
                              onMerge={handleMerge}
                            />
                          </CollapsibleContent>
                        </Collapsible>
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Timeline */}
          {timeline.length > 0 && (
            <Card>
              <CardContent className="flex flex-col gap-3 p-5">
                <h2 className="text-sm font-semibold">Inspection Timeline</h2>
                <div className="flex flex-col divide-y divide-border">
                  {timeline.map((issue) => (
                    <button
                      key={issue.id}
                      onClick={() => {
                        setOpenIssueId(issue.id);
                        document.getElementById(`issue-${issue.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                      className="flex items-center justify-between gap-3 py-2 text-left text-sm hover:text-primary"
                    >
                      <span className="text-xs text-muted-foreground">
                        {formatTime(issue.detectedAt)}
                      </span>
                      <span className="flex-1 truncate">{issue.title}</span>
                      <Badge variant={SEVERITY_VARIANT[issue.severity ?? ""] ?? "secondary"}>
                        {issue.category}
                      </Badge>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
