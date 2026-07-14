"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, FlaskConical, Sparkles, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { generateTestCases, deleteTestCase } from "./actions";

interface TestCaseRow {
  id: string;
  title: string;
  format: string;
  tags: unknown;
  steps: unknown;
  expectedResult: string;
  preconditions: string | null;
  postconditions: string | null;
  priority: string;
  severity: string;
  createdAt: Date;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

const PRIORITY_VARIANT: Record<string, "destructive" | "warning" | "secondary" | "success"> = {
  CRITICAL: "destructive",
  HIGH: "warning",
  MEDIUM: "secondary",
  LOW: "success",
};

function TestCaseDetail({ tc }: { tc: TestCaseRow }) {
  const steps = asStringArray(tc.steps);
  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
      {tc.preconditions && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Preconditions
          </p>
          <p className="text-sm">{tc.preconditions}</p>
        </div>
      )}
      {steps.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Steps</p>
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
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Expected Result
        </p>
        <p className="text-sm">{tc.expectedResult}</p>
      </div>
      {tc.postconditions && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Postconditions
          </p>
          <p className="text-sm">{tc.postconditions}</p>
        </div>
      )}
    </div>
  );
}

export function TestCasesClient({ initialTestCases }: { initialTestCases: TestCaseRow[] }) {
  const [error, formAction, isPending] = useActionState(generateTestCases, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Test cases generated.");
      formRef.current?.reset();
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteTestCase(id));
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Test Case Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Describe a feature — AI generates 5-10 test cases covering positive, negative,
            boundary, and edge scenarios, manual and BDD.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <form ref={formRef} action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="title">Feature title</Label>
              <Input id="title" name="title" placeholder="e.g. Login with email and password" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="description">Feature details</Label>
              <textarea
                id="description"
                name="description"
                rows={6}
                placeholder="Describe the feature, flows, and any constraints…"
                className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                required
              />
            </div>
            <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isPending}>
              <Sparkles className="size-4" />
              {isPending ? "Generating…" : "Generate Test Cases"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Test Cases ({initialTestCases.length})</h2>
        {initialTestCases.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <FlaskConical className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No test cases yet — describe a feature above to generate some.
              </p>
            </CardContent>
          </Card>
        ) : (
          initialTestCases.map((tc) => (
            <Card key={tc.id} className="overflow-hidden py-0">
              <Collapsible open={openId === tc.id} onOpenChange={(o) => setOpenId(o ? tc.id : null)}>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === tc.id && "rotate-180",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{tc.title}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge variant="outline">{tc.format}</Badge>
                        {asStringArray(tc.tags)
                          .slice(0, 4)
                          .map((tag) => (
                            <Badge key={tag} variant="secondary">
                              {tag}
                            </Badge>
                          ))}
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  <Badge variant={PRIORITY_VARIANT[tc.priority] ?? "secondary"}>{tc.priority}</Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(tc.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <TestCaseDetail tc={tc} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
