"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bot,
  Bug,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Plus,
  Sparkles,
  Ticket as TicketIcon,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  assignTicketToMe,
  addDeadline,
  deleteDeadline,
  generateDailySuggestions,
} from "@/app/(dashboard)/dashboard/actions";

// Fixed locale + options so server-rendered HTML matches client hydration regardless of the
// server process's or browser's default locale (avoids a hydration mismatch).
function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "2-digit", day: "2-digit" });
}

interface TicketRef {
  id: string;
  title: string;
  source?: string;
  externalId?: string | null;
}

interface BugRef {
  id: string;
  title: string;
  severity: string;
  priority: string;
}

interface FailedRunRef {
  id: string;
  scriptName: string;
  createdAt: Date;
}

interface DeadlineRef {
  id: string;
  title: string;
  dueDate: Date;
}

interface TodayAssistantData {
  hasProject: boolean;
  assignedTickets?: TicketRef[];
  unassignedTickets?: TicketRef[];
  pendingTestCaseCount?: number;
  testingProgress?: number | null;
  pendingBugs?: BugRef[];
  pendingBugsTotal?: number;
  failedRuns?: FailedRunRef[];
  deadlines?: DeadlineRef[];
}

const SEVERITY_VARIANT: Record<string, "destructive" | "warning" | "secondary"> = {
  BLOCKER: "destructive",
  CRITICAL: "destructive",
  MAJOR: "warning",
  MINOR: "secondary",
};

function SectionHeader({ icon: Icon, title, count }: { icon: typeof TicketIcon; title: string; count?: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="size-3.5 text-muted-foreground" />
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      {count !== undefined && (
        <Badge variant="secondary" className="ml-auto">
          {count}
        </Badge>
      )}
    </div>
  );
}

function DeadlineForm() {
  const [error, formAction, isPending] = useActionState(addDeadline, undefined);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") formRef.current?.reset();
    else if (error) toast.error(error);
  }, [error]);

  return (
    <form ref={formRef} action={formAction} className="flex items-center gap-1.5">
      <Input name="title" placeholder="Deadline title" className="h-8 flex-1 text-xs" required />
      <Input name="dueDate" type="date" className="h-8 w-36 text-xs" required />
      <Button type="submit" size="icon" variant="ghost" className="size-8 shrink-0" disabled={isPending}>
        <Plus className="size-4" />
      </Button>
    </form>
  );
}

export function TodayQAAssistant({ data }: { data: TodayAssistantData }) {
  const [isPending, startTransition] = useTransition();
  const [suggestions, setSuggestions] = React.useState<string[] | null>(null);
  const [isGenerating, setIsGenerating] = React.useState(false);

  if (!data.hasProject) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
          <Sparkles className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Create a project to unlock Today&apos;s QA Assistant.
          </p>
        </CardContent>
      </Card>
    );
  }

  function handleClaim(ticketId: string) {
    startTransition(() => assignTicketToMe(ticketId));
  }

  function handleDeleteDeadline(id: string) {
    startTransition(() => deleteDeadline(id));
  }

  async function handleGenerateSuggestions() {
    setIsGenerating(true);
    const result = await generateDailySuggestions();
    setIsGenerating(false);
    if (result.ok) setSuggestions(result.suggestions);
    else toast.error(result.error);
  }

  const assignedTickets = data.assignedTickets ?? [];
  const unassignedTickets = data.unassignedTickets ?? [];
  const pendingBugs = data.pendingBugs ?? [];
  const failedRuns = data.failedRuns ?? [];
  const deadlines = data.deadlines ?? [];

  return (
    <Card>
      <CardContent className="flex flex-col gap-5 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Today&apos;s QA Assistant</h2>
          <Badge variant="secondary">Live</Badge>
        </div>

        {/* Testing progress */}
        <div>
          <SectionHeader icon={ClipboardList} title="Sprint / Testing Progress" />
          {data.testingProgress === null || data.testingProgress === undefined ? (
            <p className="mt-1.5 text-xs text-muted-foreground">No test cases executed yet.</p>
          ) : (
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full brand-gradient-bg"
                  style={{ width: `${data.testingProgress}%` }}
                />
              </div>
              <span className="text-xs font-medium">{data.testingProgress}%</span>
            </div>
          )}
          <p className="mt-1 text-[11px] text-muted-foreground">
            % of test cases executed at least once
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Assigned tickets */}
          <div>
            <SectionHeader icon={TicketIcon} title="Assigned Tickets" count={assignedTickets.length} />
            <div className="mt-1.5 flex flex-col gap-1">
              {assignedTickets.length === 0 && unassignedTickets.length === 0 && (
                <p className="text-xs text-muted-foreground">No tickets yet.</p>
              )}
              {assignedTickets.map((t) => (
                <Link key={t.id} href="/tickets" className="truncate text-xs hover:text-primary">
                  {t.title}
                </Link>
              ))}
              {unassignedTickets.slice(0, 3).map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-muted-foreground">{t.title}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 shrink-0 gap-1 px-1.5 text-[11px]"
                    disabled={isPending}
                    onClick={() => handleClaim(t.id)}
                  >
                    <UserPlus className="size-3" />
                    Claim
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Pending test cases */}
          <div>
            <SectionHeader icon={CheckCircle2} title="Pending Test Cases" />
            <p className="mt-1.5 text-2xl font-semibold">{data.pendingTestCaseCount ?? 0}</p>
            <p className="text-[11px] text-muted-foreground">not yet executed</p>
          </div>

          {/* Pending bugs */}
          <div>
            <SectionHeader icon={Bug} title="Pending Bugs" count={data.pendingBugsTotal ?? 0} />
            <div className="mt-1.5 flex flex-col gap-1">
              {pendingBugs.length === 0 ? (
                <p className="text-xs text-muted-foreground">No open bugs.</p>
              ) : (
                pendingBugs.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs">{b.title}</span>
                    <Badge variant={SEVERITY_VARIANT[b.severity] ?? "secondary"} className="shrink-0">
                      {b.severity}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Failed automation */}
          <div>
            <SectionHeader icon={XCircle} title="Failed Automation" count={failedRuns.length} />
            <div className="mt-1.5 flex flex-col gap-1">
              {failedRuns.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nothing failing.</p>
              ) : (
                failedRuns.map((r) => (
                  <Link key={r.id} href="/execution" className="truncate text-xs text-destructive hover:underline">
                    {r.scriptName}
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Deadlines */}
        <div>
          <SectionHeader icon={Calendar} title="Upcoming Deadlines (14 days)" count={deadlines.length} />
          <div className="mt-1.5 flex flex-col gap-1">
            {deadlines.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{d.title}</span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-muted-foreground">
                    {formatDate(d.dueDate)}
                  </span>
                  <button
                    onClick={() => handleDeleteDeadline(d.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              </div>
            ))}
            <DeadlineForm />
          </div>
        </div>

        {/* AI Suggestions */}
        <div className="rounded-lg border border-dashed border-border p-3">
          <div className="flex items-center justify-between">
            <SectionHeader icon={Bot} title="AI Suggestions" />
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 text-xs"
              disabled={isGenerating}
              onClick={handleGenerateSuggestions}
            >
              <Sparkles className="size-3.5" />
              {isGenerating ? "Thinking…" : suggestions ? "Refresh" : "Generate"}
            </Button>
          </div>
          {suggestions ? (
            <ul className="mt-2 flex flex-col gap-1.5">
              {suggestions.map((s, i) => (
                <li key={i} className="flex gap-1.5 text-xs">
                  <AlertTriangle className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Click Generate for AI-suggested next actions based on today&apos;s real data.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
