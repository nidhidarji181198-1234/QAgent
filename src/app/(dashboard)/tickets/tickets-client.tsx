"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, ExternalLink, Sparkles, Ticket as TicketIcon, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { analyzeTicket, deleteTicket, fetchAndAnalyzeJiraTicket } from "./actions";

interface TicketAnalysis {
  functionalExplanation: string;
  backendImpact: string;
  frontendImpact: string;
  apiImpact: string;
  dbImpact: string;
  smokeTests: string[];
  sanityTests: string[];
  regressionTests: string[];
  exploratoryTests: string[];
  testStrategy: string;
}

interface TicketRow {
  id: string;
  title: string;
  source: string;
  externalId: string | null;
  createdAt: Date;
  aiAnalysis: unknown;
  automationCandidates: unknown;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asAnalysis(value: unknown): TicketAnalysis | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  return {
    functionalExplanation: asText(raw.functionalExplanation),
    backendImpact: asText(raw.backendImpact),
    frontendImpact: asText(raw.frontendImpact),
    apiImpact: asText(raw.apiImpact),
    dbImpact: asText(raw.dbImpact),
    smokeTests: asStringArray(raw.smokeTests),
    sanityTests: asStringArray(raw.sanityTests),
    regressionTests: asStringArray(raw.regressionTests),
    exploratoryTests: asStringArray(raw.exploratoryTests),
    testStrategy: asText(raw.testStrategy),
  };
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

function BulletSection({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <ul className="flex flex-col gap-1 text-sm">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-muted-foreground">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TicketDetail({ ticket }: { ticket: TicketRow }) {
  const analysis = asAnalysis(ticket.aiAnalysis);
  const automationCandidates = asStringArray(ticket.automationCandidates);
  if (!analysis) return null;

  const impacts = [
    { label: "Functional", value: analysis.functionalExplanation },
    { label: "Backend", value: analysis.backendImpact },
    { label: "Frontend", value: analysis.frontendImpact },
    { label: "API", value: analysis.apiImpact },
    { label: "Database", value: analysis.dbImpact },
  ].filter((i) => i.value);

  return (
    <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
      {analysis.testStrategy && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Test Strategy
          </p>
          <p className="text-sm">{analysis.testStrategy}</p>
        </div>
      )}

      {impacts.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {impacts.map((i) => (
            <div key={i.label} className="rounded-lg bg-muted/50 px-3 py-2">
              <p className="text-xs font-semibold text-muted-foreground">{i.label} impact</p>
              <p className="text-sm">{i.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <BulletSection title="Smoke Tests" items={analysis.smokeTests} />
        <BulletSection title="Sanity Tests" items={analysis.sanityTests} />
        <BulletSection title="Regression Tests" items={analysis.regressionTests} />
        <BulletSection title="Exploratory Tests" items={analysis.exploratoryTests} />
        <BulletSection title="Automation Candidates" items={automationCandidates} />
      </div>
    </div>
  );
}

export function TicketsClient({
  initialTickets,
  jiraConnected,
}: {
  initialTickets: TicketRow[];
  jiraConnected: boolean;
}) {
  const [pasteError, pasteAction, isPasting] = useActionState(analyzeTicket, undefined);
  const [jiraError, jiraAction, isFetching] = useActionState(fetchAndAnalyzeJiraTicket, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const pasteFormRef = React.useRef<HTMLFormElement>(null);
  const jiraFormRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (pasteError === "OK") {
      toast.success("Ticket analyzed.");
      pasteFormRef.current?.reset();
    } else if (pasteError) {
      toast.error(pasteError);
    }
  }, [pasteError]);

  React.useEffect(() => {
    if (jiraError === "OK") {
      toast.success("Ticket fetched from Jira and analyzed.");
      jiraFormRef.current?.reset();
    } else if (jiraError) {
      toast.error(jiraError);
    }
  }, [jiraError]);

  function handleDelete(id: string) {
    startTransition(() => deleteTicket(id));
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Ticket Intelligence</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste a ticket or fetch one from Jira — AI explains its impact and generates
            smoke, sanity, regression, and exploratory test ideas plus automation candidates.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <Tabs defaultValue="paste">
            <TabsList>
              <TabsTrigger value="paste">Paste text</TabsTrigger>
              <TabsTrigger value="jira">Fetch from Jira</TabsTrigger>
            </TabsList>

            <TabsContent value="paste">
              <form ref={pasteFormRef} action={pasteAction} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="title">Ticket title</Label>
                  <Input id="title" name="title" placeholder="e.g. Add bulk export to CSV" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="description">Description</Label>
                  <textarea
                    id="description"
                    name="description"
                    rows={6}
                    placeholder="Paste the ticket description / acceptance criteria…"
                    className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    required
                  />
                </div>
                <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isPasting}>
                  <Sparkles className="size-4" />
                  {isPasting ? "Analyzing…" : "Analyze with AI"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="jira">
              {jiraConnected ? (
                <form ref={jiraFormRef} action={jiraAction} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="ticketKey">Jira ticket key</Label>
                    <Input id="ticketKey" name="ticketKey" placeholder="e.g. QA-123" required />
                    <p className="text-[11px] text-muted-foreground">
                      Pulls the summary and description straight from Jira, then runs the same
                      AI analysis on it.
                    </p>
                  </div>
                  <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isFetching}>
                    <Sparkles className="size-4" />
                    {isFetching ? "Fetching & analyzing…" : "Fetch & Analyze"}
                  </Button>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Connect Jira in{" "}
                  <a href="/settings/integrations" className="font-medium text-primary hover:underline">
                    Settings → Integrations
                  </a>{" "}
                  to fetch tickets by key.
                </p>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Analyzed Tickets</h2>
        {initialTickets.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <TicketIcon className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Nothing analyzed yet — paste a ticket above to get started.
              </p>
            </CardContent>
          </Card>
        ) : (
          initialTickets.map((ticket) => (
            <Card key={ticket.id} className="overflow-hidden py-0">
              <Collapsible open={openId === ticket.id} onOpenChange={(o) => setOpenId(o ? ticket.id : null)}>
                <div className="flex items-center justify-between px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === ticket.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{ticket.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(ticket.createdAt)}
                      </p>
                    </div>
                  </CollapsibleTrigger>
                  {ticket.source === "JIRA" && ticket.externalId && (
                    <Badge variant="outline" className="gap-1">
                      <ExternalLink className="size-3" />
                      {ticket.externalId}
                    </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(ticket.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <TicketDetail ticket={ticket} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
