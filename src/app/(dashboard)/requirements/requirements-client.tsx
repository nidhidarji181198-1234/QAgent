"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, FileText, Sparkles, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { analyzeRequirement, deleteRequirement } from "./actions";

interface RequirementRow {
  id: string;
  title: string;
  createdAt: Date;
  aiSummary: string | null;
  ambiguities: unknown;
  userStories: unknown;
  acceptanceCriteria: unknown;
  edgeCases: unknown;
  assumptions: unknown;
  businessRules: unknown;
  functionalRequirements: unknown;
  nonFunctionalRequirements: unknown;
  risks: unknown;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function asUserStories(value: unknown): { as: string; iWant: string; soThat: string }[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is { as: string; iWant: string; soThat: string } =>
      v && typeof v === "object" && "as" in v && "iWant" in v && "soThat" in v,
  );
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

function RequirementDetail({ req }: { req: RequirementRow }) {
  const stories = asUserStories(req.userStories);
  return (
    <div className="flex flex-col gap-4 border-t border-border px-4 py-4">
      {req.aiSummary && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Summary</p>
          <p className="text-sm">{req.aiSummary}</p>
        </div>
      )}

      {stories.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            User Stories
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {stories.map((s, i) => (
              <li key={i} className="rounded-lg bg-muted/50 px-3 py-2">
                As a <span className="font-medium">{s.as}</span>, I want{" "}
                <span className="font-medium">{s.iWant}</span>, so that {s.soThat}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <BulletSection title="Ambiguities / Gaps" items={asStringArray(req.ambiguities)} />
        <BulletSection title="Acceptance Criteria" items={asStringArray(req.acceptanceCriteria)} />
        <BulletSection title="Edge Cases" items={asStringArray(req.edgeCases)} />
        <BulletSection title="Assumptions" items={asStringArray(req.assumptions)} />
        <BulletSection title="Business Rules" items={asStringArray(req.businessRules)} />
        <BulletSection
          title="Functional Requirements"
          items={asStringArray(req.functionalRequirements)}
        />
        <BulletSection
          title="Non-Functional Requirements"
          items={asStringArray(req.nonFunctionalRequirements)}
        />
        <BulletSection title="Risks" items={asStringArray(req.risks)} />
      </div>
    </div>
  );
}

export function RequirementsClient({ initialRequirements }: { initialRequirements: RequirementRow[] }) {
  const [error, formAction, isPending] = useActionState(analyzeRequirement, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Requirement analyzed.");
      formRef.current?.reset();
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteRequirement(id));
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Requirement Intelligence</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste a BRD, FRD, PRD, or user story below — AI will summarize it, flag
            ambiguities, and generate user stories, acceptance criteria, and more.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <form ref={formRef} action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" placeholder="e.g. Checkout flow — v2 requirements" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rawContent">Requirement text</Label>
              <textarea
                id="rawContent"
                name="rawContent"
                rows={8}
                placeholder="Paste your BRD/FRD/PRD or user story here…"
                className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                required
              />
            </div>
            <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isPending}>
              <Sparkles className="size-4" />
              {isPending ? "Analyzing…" : "Analyze with AI"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Analyzed Requirements</h2>
        {initialRequirements.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <FileText className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Nothing analyzed yet — paste a requirement above to get started.
              </p>
            </CardContent>
          </Card>
        ) : (
          initialRequirements.map((req) => (
            <Card key={req.id} className="overflow-hidden py-0">
              <Collapsible open={openId === req.id} onOpenChange={(o) => setOpenId(o ? req.id : null)}>
                <div className="flex items-center justify-between px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === req.id && "rotate-180",
                      )}
                    />
                    <div>
                      <p className="text-sm font-medium">{req.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(req.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </CollapsibleTrigger>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(req.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <RequirementDetail req={req} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
