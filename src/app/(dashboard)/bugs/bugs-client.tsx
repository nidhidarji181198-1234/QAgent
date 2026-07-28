"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { Bug as BugIcon, ChevronDown, ExternalLink, Sparkles, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { draftBug, deleteBug, pushBugToJira, pushBugToGithub, pushBugToAzureDevOps, pushBugToZoho } from "./actions";

interface BugRow {
  id: string;
  title: string;
  description: string | null;
  stepsToReproduce: unknown;
  expectedResult: string | null;
  actualResult: string | null;
  rootCause: string | null;
  severity: string;
  priority: string;
  status: string;
  pushedTo: string;
  externalId: string | null;
  createdAt: Date;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

// Fixed locale + options so server-rendered HTML matches client hydration regardless of the
// server process's or browser's default locale (avoids a hydration mismatch).
function formatDateTime(date: Date | string) {
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SEVERITY_VARIANT: Record<string, "destructive" | "warning" | "secondary" | "success"> = {
  BLOCKER: "destructive",
  CRITICAL: "destructive",
  MAJOR: "warning",
  MINOR: "secondary",
};

function BugDetail({ bug }: { bug: BugRow }) {
  const steps = asStringArray(bug.stepsToReproduce);
  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
      {bug.description && <p className="text-sm">{bug.description}</p>}

      {steps.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Steps to Reproduce
          </p>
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

      <div className="grid gap-2 sm:grid-cols-2">
        {bug.expectedResult && (
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <p className="text-xs font-semibold text-muted-foreground">Expected</p>
            <p className="text-sm">{bug.expectedResult}</p>
          </div>
        )}
        {bug.actualResult && (
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <p className="text-xs font-semibold text-muted-foreground">Actual</p>
            <p className="text-sm">{bug.actualResult}</p>
          </div>
        )}
      </div>

      {bug.rootCause && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Root Cause (AI hypothesis)
          </p>
          <p className="text-sm">{bug.rootCause}</p>
        </div>
      )}
    </div>
  );
}

export function BugsClient({
  initialBugs,
  jiraConnected,
  githubConnected,
  azureConnected,
  zohoConnected,
}: {
  initialBugs: BugRow[];
  jiraConnected: boolean;
  githubConnected: boolean;
  azureConnected: boolean;
  zohoConnected: boolean;
}) {
  const [error, formAction, isPending] = useActionState(draftBug, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [pushingId, setPushingId] = React.useState<string | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [relatedTicketByBug, setRelatedTicketByBug] = React.useState<Record<string, string>>({});
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Bug report drafted.");
      formRef.current?.reset();
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteBug(id));
  }

  async function handlePushToJira(bug: BugRow) {
    setPushingId(bug.id);
    const relatedTicketKey = relatedTicketByBug[bug.id]?.trim();
    const result = await pushBugToJira(bug.id, relatedTicketKey || undefined);
    setPushingId(null);
    if (result.ok) {
      const linkNote = result.linkedTo
        ? result.linkedAsComment
          ? ` (noted on ${result.linkedTo} via comment)`
          : ` (linked to ${result.linkedTo})`
        : "";
      toast.success(`Pushed to Jira as ${result.key} (filed as ${result.issueTypeUsed})${linkNote}.`);
    } else {
      toast.error(result.error);
    }
  }

  async function handlePushToGithub(bug: BugRow) {
    setPushingId(bug.id);
    const result = await pushBugToGithub(bug.id);
    setPushingId(null);
    if (result.ok) toast.success(`Pushed to GitHub as #${result.number}.`);
    else toast.error(result.error);
  }

  async function handlePushToAzure(bug: BugRow) {
    setPushingId(bug.id);
    const result = await pushBugToAzureDevOps(bug.id);
    setPushingId(null);
    if (result.ok) toast.success(`Pushed to Azure DevOps as ${result.workItemTypeUsed} #${result.id}.`);
    else toast.error(result.error);
  }

  async function handlePushToZoho(bug: BugRow) {
    setPushingId(bug.id);
    const result = await pushBugToZoho(bug.id);
    setPushingId(null);
    if (result.ok) toast.success(`Pushed to Zoho as bug ${result.id}.`);
    else toast.error(result.error);
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bug Intelligence</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste raw notes, console errors, or what you observed — AI drafts a structured bug
            report: title, repro steps, expected/actual, severity, priority, and root cause.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <form ref={formRef} action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="rawNotes" className="text-sm font-medium">
                What happened?
              </label>
              <textarea
                id="rawNotes"
                name="rawNotes"
                rows={6}
                placeholder="e.g. Clicked 'Save' on the profile form, page froze for ~5s then showed a blank screen. Console showed: TypeError: Cannot read properties of undefined (reading 'id')…"
                className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                required
              />
            </div>
            <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isPending}>
              <Sparkles className="size-4" />
              {isPending ? "Drafting…" : "Draft Bug Report"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Bugs ({initialBugs.length})</h2>
        {initialBugs.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <BugIcon className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No bugs logged yet.</p>
            </CardContent>
          </Card>
        ) : (
          initialBugs.map((bug) => (
            <Card key={bug.id} className="overflow-hidden py-0">
              <Collapsible open={openId === bug.id} onOpenChange={(o) => setOpenId(o ? bug.id : null)}>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === bug.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{bug.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(bug.createdAt)}
                      </p>
                    </div>
                  </CollapsibleTrigger>
                  <Badge variant={SEVERITY_VARIANT[bug.severity] ?? "secondary"}>{bug.severity}</Badge>
                  <Badge variant="outline">{bug.priority}</Badge>
                  {bug.pushedTo !== "NONE" && bug.externalId ? (
                    <Badge variant="success" className="gap-1">
                      <ExternalLink className="size-3" />
                      {bug.pushedTo === "JIRA" ? "Jira" : bug.pushedTo === "GITHUB" ? "GitHub" : bug.pushedTo === "AZURE" ? "Azure" : "Zoho"}: {bug.externalId}
                    </Badge>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {jiraConnected && (
                        <>
                          <Input
                            value={relatedTicketByBug[bug.id] ?? ""}
                            onChange={(e) =>
                              setRelatedTicketByBug((prev) => ({ ...prev, [bug.id]: e.target.value }))
                            }
                            placeholder="Related ticket (optional)"
                            className="h-8 w-40 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={pushingId === bug.id}
                            onClick={() => handlePushToJira(bug)}
                          >
                            {pushingId === bug.id ? "Pushing…" : "Push to Jira"}
                          </Button>
                        </>
                      )}
                      {githubConnected && (
                        <Button size="sm" variant="outline" disabled={pushingId === bug.id} onClick={() => handlePushToGithub(bug)}>
                          {pushingId === bug.id ? "Pushing…" : "Push to GitHub"}
                        </Button>
                      )}
                      {azureConnected && (
                        <Button size="sm" variant="outline" disabled={pushingId === bug.id} onClick={() => handlePushToAzure(bug)}>
                          {pushingId === bug.id ? "Pushing…" : "Push to Azure"}
                        </Button>
                      )}
                      {zohoConnected && (
                        <Button size="sm" variant="outline" disabled={pushingId === bug.id} onClick={() => handlePushToZoho(bug)}>
                          {pushingId === bug.id ? "Pushing…" : "Push to Zoho"}
                        </Button>
                      )}
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(bug.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <BugDetail bug={bug} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
