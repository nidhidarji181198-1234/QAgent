"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, ClipboardList, Sparkles, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { generateTestPlan, deleteTestPlan } from "./actions";

interface TestPlanRow {
  id: string;
  title: string;
  createdAt: Date;
  scope: string | null;
  entryCriteria: string | null;
  exitCriteria: string | null;
  riskMatrix: unknown;
  milestones: unknown;
  content: unknown;
}

function asRiskMatrix(value: unknown): { area: string; risk: string; level: string }[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is { area: string; risk: string; level: string } => !!v && typeof v === "object");
}

function asMilestones(value: unknown): { name: string; description: string }[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is { name: string; description: string } => !!v && typeof v === "object");
}

function asCoverage(value: unknown): string[] {
  if (!value || typeof value !== "object" || !("coverage" in value)) return [];
  const coverage = (value as { coverage: unknown }).coverage;
  return Array.isArray(coverage) ? coverage.filter((v): v is string => typeof v === "string") : [];
}

const RISK_VARIANT: Record<string, "destructive" | "warning" | "success" | "secondary"> = {
  High: "destructive",
  Medium: "warning",
  Low: "success",
};

function TestPlanDetail({ plan }: { plan: TestPlanRow }) {
  const risks = asRiskMatrix(plan.riskMatrix);
  const milestones = asMilestones(plan.milestones);
  const coverage = asCoverage(plan.content);

  return (
    <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
      {plan.scope && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Scope</p>
          <p className="text-sm">{plan.scope}</p>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {plan.entryCriteria && (
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <p className="text-xs font-semibold text-muted-foreground">Entry Criteria</p>
            <p className="text-sm">{plan.entryCriteria}</p>
          </div>
        )}
        {plan.exitCriteria && (
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <p className="text-xs font-semibold text-muted-foreground">Exit Criteria</p>
            <p className="text-sm">{plan.exitCriteria}</p>
          </div>
        )}
      </div>

      {risks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Risk Matrix</p>
          <div className="flex flex-col gap-1.5">
            {risks.map((r, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                <div>
                  <p className="text-sm font-medium">{r.area}</p>
                  <p className="text-xs text-muted-foreground">{r.risk}</p>
                </div>
                <Badge variant={RISK_VARIANT[r.level] ?? "secondary"}>{r.level}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {milestones.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Milestones</p>
          <ul className="flex flex-col gap-1.5 text-sm">
            {milestones.map((m, i) => (
              <li key={i} className="rounded-lg bg-muted/50 px-3 py-2">
                <span className="font-medium">{m.name}</span> — {m.description}
              </li>
            ))}
          </ul>
        </div>
      )}

      {coverage.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Coverage</p>
          <ul className="flex flex-col gap-1 text-sm">
            {coverage.map((c, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted-foreground">•</span>
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function TestPlanningClient({ initialPlans }: { initialPlans: TestPlanRow[] }) {
  const [error, formAction, isPending] = useActionState(generateTestPlan, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Test plan generated.");
      formRef.current?.reset();
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteTestPlan(id));
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Test Planning</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Describe a feature or sprint scope — AI generates scope, risk matrix, entry/exit
            criteria, milestones, and coverage.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <form ref={formRef} action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="title">Plan title</Label>
              <Input id="title" name="title" placeholder="e.g. Sprint 14 — Checkout revamp" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="description">What needs testing?</Label>
              <textarea
                id="description"
                name="description"
                rows={6}
                placeholder="Describe the feature, scope, or sprint goals…"
                className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                required
              />
            </div>
            <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isPending}>
              <Sparkles className="size-4" />
              {isPending ? "Generating…" : "Generate Test Plan"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Test Plans</h2>
        {initialPlans.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <ClipboardList className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No test plans yet — describe a feature above to generate one.
              </p>
            </CardContent>
          </Card>
        ) : (
          initialPlans.map((plan) => (
            <Card key={plan.id} className="overflow-hidden py-0">
              <Collapsible open={openId === plan.id} onOpenChange={(o) => setOpenId(o ? plan.id : null)}>
                <div className="flex items-center justify-between px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === plan.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{plan.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(plan.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </CollapsibleTrigger>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(plan.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <TestPlanDetail plan={plan} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
