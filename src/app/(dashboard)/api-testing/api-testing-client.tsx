"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { Bot, ChevronDown, ExternalLink, Sparkles, Trash2, Webhook } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { generateApiTestCases, deleteApiTestCase } from "./actions";
import { generateApiAutomationScript } from "@/app/(dashboard)/automation/actions";

interface ApiTestCaseRow {
  id: string;
  title: string;
  tags: unknown;
  steps: unknown;
  expectedResult: string;
  priority: string;
  severity: string;
  createdAt: Date;
  automationScripts: { id: string }[];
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

function ApiTestCaseDetail({ tc }: { tc: ApiTestCaseRow }) {
  const steps = asStringArray(tc.steps);
  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-4">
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
    </div>
  );
}

export function ApiTestingClient({ initialTestCases }: { initialTestCases: ApiTestCaseRow[] }) {
  const [error, formAction, isPending] = useActionState(generateApiTestCases, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [automatingId, setAutomatingId] = React.useState<string | null>(null);
  const [automated, setAutomated] = React.useState<Record<string, boolean>>({});
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("API test cases generated.");
      formRef.current?.reset();
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleDelete(id: string) {
    startTransition(() => deleteApiTestCase(id));
  }

  async function handleGenerateAutomation(id: string) {
    setAutomatingId(id);
    const result = await generateApiAutomationScript(id);
    setAutomatingId(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setAutomated((prev) => ({ ...prev, [id]: true }));
    toast.success("API automation script generated.");
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">API Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste an endpoint description (OpenAPI snippet, Postman-style spec, or plain prose) —
            AI generates positive, negative, schema-validation, and security test cases.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          <form ref={formRef} action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="endpointDescription" className="text-sm font-medium">
                Endpoint description
              </label>
              <textarea
                id="endpointDescription"
                name="endpointDescription"
                rows={8}
                placeholder={`e.g.\nGET /api/users/{id}\nReturns a user object: { id, name, email, createdAt }.\nRequires Bearer auth. Returns 404 if not found, 401 if unauthenticated.`}
                className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 font-mono"
                required
              />
            </div>
            <Button type="submit" variant="brand" className="gap-2 self-start" disabled={isPending}>
              <Sparkles className="size-4" />
              {isPending ? "Generating…" : "Generate API Tests"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">API Test Cases ({initialTestCases.length})</h2>
        {initialTestCases.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Webhook className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No API test cases yet — describe an endpoint above to generate some.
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
                        {asStringArray(tc.tags)
                          .filter((t) => t !== "api")
                          .map((tag) => (
                            <Badge key={tag} variant="secondary">
                              {tag}
                            </Badge>
                          ))}
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  <Badge variant={PRIORITY_VARIANT[tc.priority] ?? "secondary"}>{tc.priority}</Badge>
                  <div onClick={(e) => e.stopPropagation()}>
                    {automated[tc.id] || tc.automationScripts.length > 0 ? (
                      <Button asChild size="sm" variant="outline" className="gap-1.5">
                        <Link href="/automation">
                          <ExternalLink className="size-3.5" />
                          View Automation
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        disabled={automatingId === tc.id}
                        onClick={() => handleGenerateAutomation(tc.id)}
                      >
                        <Bot className="size-3.5" />
                        {automatingId === tc.id ? "Generating…" : "Generate Automation"}
                      </Button>
                    )}
                  </div>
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
                  <ApiTestCaseDetail tc={tc} />
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
