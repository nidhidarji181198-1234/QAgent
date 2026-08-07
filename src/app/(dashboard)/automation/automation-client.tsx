"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { toast } from "sonner";
import { Bot, ChevronDown, Copy, Sparkles, Trash2 } from "lucide-react";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { generateAutomationScript, deleteAutomationScript } from "./actions";

interface TestCaseOption {
  id: string;
  title: string;
}

interface ScriptRow {
  id: string;
  name: string;
  framework: string;
  code: string;
  createdAt: Date;
  testCase: { title: string; tags: unknown } | null;
}

function isApiTagged(tags: unknown): boolean {
  return Array.isArray(tags) && tags.includes("api");
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = React.useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="relative">
      <Button
        variant="secondary"
        size="sm"
        onClick={handleCopy}
        className="absolute right-2 top-2 gap-1.5"
      >
        <Copy className="size-3.5" />
        {copied ? "Copied" : "Copy"}
      </Button>
      <pre className="max-h-[480px] overflow-auto rounded-lg bg-[#0d1117] p-4 text-xs leading-relaxed text-[#e6edf3]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function AutomationClient({
  testCaseOptions,
  initialScripts,
}: {
  testCaseOptions: TestCaseOption[];
  initialScripts: ScriptRow[];
}) {
  const [error, formAction, isPending] = useActionState(generateAutomationScript, undefined);
  const [isDeleting, startTransition] = useTransition();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [selectedTestCase, setSelectedTestCase] = React.useState("");

  React.useEffect(() => {
    if (error === "OK") {
      toast.success("Playwright script generated.");
      setSelectedTestCase("");
    } else if (error) {
      toast.error(error);
    }
  }, [error]);

  function handleSubmit(formData: FormData) {
    formData.set("testCaseId", selectedTestCase);
    formAction(formData);
  }

  function handleDelete(id: string) {
    startTransition(() => deleteAutomationScript(id));
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Automation Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a test case and generate a runnable Playwright (TypeScript) test for it.
          </p>
        </div>
        <Badge variant="secondary">v1 · Playwright</Badge>
      </div>

      <Card>
        <CardContent className="p-5">
          {testCaseOptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No test cases yet — generate some in Test Case Studio first, then come back here
              to automate them.
            </p>
          ) : (
            <form action={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium">Test case to automate</label>
                <Select value={selectedTestCase} onValueChange={setSelectedTestCase}>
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
              <Button
                type="submit"
                variant="brand"
                className="gap-2 self-start"
                disabled={isPending || !selectedTestCase}
              >
                <Sparkles className="size-4" />
                {isPending ? "Generating…" : "Generate Playwright Script"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Automation Scripts ({initialScripts.length})</h2>
        {initialScripts.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Bot className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No scripts generated yet.</p>
            </CardContent>
          </Card>
        ) : (
          initialScripts.map((script) => (
            <Card key={script.id} className="overflow-hidden py-0">
              <Collapsible open={openId === script.id} onOpenChange={(o) => setOpenId(o ? script.id : null)}>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <CollapsibleTrigger className="flex flex-1 items-center gap-2 text-left">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform",
                        openId === script.id && "rotate-180",
                      )}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">{script.name}</p>
                        {isApiTagged(script.testCase?.tags) && <Badge variant="secondary">API</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {script.framework} · {new Date(script.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </CollapsibleTrigger>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={isDeleting}
                    onClick={() => handleDelete(script.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <CollapsibleContent>
                  <div className="border-t border-border p-4">
                    <CodeBlock code={script.code} />
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
