"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Wand2,
  Sparkles,
  ListChecks,
  Database,
  Bot,
  Webhook,
  Lightbulb,
  ShieldAlert,
  ClipboardX,
  RotateCcw,
  ExternalLink,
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
import {
  runCopilotAnalysis,
  createTestCasesFromCopilot,
  createTestDataFromCopilot,
  createAutomationFromCopilot,
  createApiTestsFromCopilot,
  type CopilotPreview,
} from "./actions";

type SectionKey = "testCases" | "testData" | "automation" | "apiTests";

const SEVERITY_VARIANT: Record<string, "destructive" | "warning" | "secondary"> = {
  HIGH: "destructive",
  MEDIUM: "warning",
  LOW: "secondary",
};

function SectionCard({
  icon,
  title,
  children,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {icon}
            <h3 className="text-sm font-semibold">{title}</h3>
          </div>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Nothing to show.</p>;
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2">
          <span className="text-muted-foreground">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function CopilotClient() {
  const [freeText, setFreeText] = React.useState("");
  const [preview, setPreview] = React.useState<CopilotPreview | null>(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [busy, setBusy] = React.useState<SectionKey | "all" | null>(null);
  const [created, setCreated] = React.useState<Partial<Record<SectionKey, boolean>>>({});
  const [testDataFormat, setTestDataFormat] = React.useState<"JSON" | "CSV" | "SQL">("JSON");

  async function handleAnalyze() {
    if (freeText.trim().length < 10) {
      toast.error("Describe what you're testing in a bit more detail.");
      return;
    }
    setIsAnalyzing(true);
    setPreview(null);
    setCreated({});
    const result = await runCopilotAnalysis(freeText);
    setIsAnalyzing(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setPreview(result.preview);
  }

  async function handleCreateTestCases() {
    if (!preview) return;
    setBusy("testCases");
    const result = await createTestCasesFromCopilot({
      title: preview.matchedArtifact.title ?? `Copilot: ${freeText.slice(0, 80)}`,
      description: preview.featureSummary,
      ticketId: preview.matchedArtifact.type === "ticket" ? (preview.matchedArtifact.id ?? undefined) : undefined,
    });
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setCreated((prev) => ({ ...prev, testCases: true }));
    toast.success("Test cases created.");
  }

  async function handleCreateTestData() {
    if (!preview) return;
    setBusy("testData");
    const result = await createTestDataFromCopilot({
      name: preview.matchedArtifact.title ?? `Copilot dataset: ${freeText.slice(0, 60)}`,
      description: preview.featureSummary,
      format: testDataFormat,
    });
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setCreated((prev) => ({ ...prev, testData: true }));
    toast.success("Test data created.");
  }

  async function handleCreateAutomation() {
    if (!preview) return;
    setBusy("automation");
    const result = await createAutomationFromCopilot({
      title: preview.automationOutline.title,
      steps: preview.automationOutline.steps,
      expectedResult: preview.automationOutline.expectedResult,
      preconditions: preview.automationOutline.preconditions,
    });
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setCreated((prev) => ({ ...prev, automation: true }));
    toast.success("Automation script created.");
  }

  async function handleCreateApiTests() {
    if (!preview) return;
    setBusy("apiTests");
    const result = await createApiTestsFromCopilot({
      endpointDescription: [preview.featureSummary, ...preview.apiTestsOutline.highlights].join("\n"),
    });
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setCreated((prev) => ({ ...prev, apiTests: true }));
    toast.success("API tests created.");
  }

  async function handleCreateAll() {
    if (!preview) return;
    setBusy("all");
    const sections: { key: SectionKey; run: () => Promise<{ ok: true } | { ok: false; error: string }> }[] = [
      {
        key: "testCases" as SectionKey,
        run: () =>
          createTestCasesFromCopilot({
            title: preview.matchedArtifact.title ?? `Copilot: ${freeText.slice(0, 80)}`,
            description: preview.featureSummary,
            ticketId: preview.matchedArtifact.type === "ticket" ? (preview.matchedArtifact.id ?? undefined) : undefined,
          }),
      },
      {
        key: "testData" as SectionKey,
        run: () =>
          createTestDataFromCopilot({
            name: preview.matchedArtifact.title ?? `Copilot dataset: ${freeText.slice(0, 60)}`,
            description: preview.featureSummary,
            format: testDataFormat,
          }),
      },
      {
        key: "automation" as SectionKey,
        run: () =>
          createAutomationFromCopilot({
            title: preview.automationOutline.title,
            steps: preview.automationOutline.steps,
            expectedResult: preview.automationOutline.expectedResult,
            preconditions: preview.automationOutline.preconditions,
          }),
      },
      ...(preview.apiTestsOutline.applicable
        ? [
            {
              key: "apiTests" as SectionKey,
              run: () =>
                createApiTestsFromCopilot({
                  endpointDescription: [preview.featureSummary, ...preview.apiTestsOutline.highlights].join("\n"),
                }),
            },
          ]
        : []),
    ].filter((s) => !created[s.key]);

    const results = await Promise.allSettled(sections.map((s) => s.run()));
    setBusy(null);

    const nextCreated: Partial<Record<SectionKey, boolean>> = {};
    const failures: string[] = [];
    results.forEach((r, i) => {
      const key = sections[i].key;
      if (r.status !== "fulfilled") {
        failures.push(`${key}: ${(r.reason as Error).message}`);
        return;
      }
      const value = r.value;
      if (value.ok) {
        nextCreated[key] = true;
      } else {
        failures.push(`${key}: ${value.error}`);
      }
    });
    setCreated((prev) => ({ ...prev, ...nextCreated }));

    const succeededCount = Object.keys(nextCreated).length;
    if (failures.length === 0) {
      toast.success(`Created ${succeededCount} of ${sections.length} artifact(s).`);
    } else {
      toast.error(`${succeededCount} of ${sections.length} created — ${failures.join("; ")}`);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI QA Copilot</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Describe what you&apos;re testing in plain language — Copilot matches it to a requirement or
            ticket, plans test scenarios, test cases, test data, automation, and API tests, and flags
            risks a spec might miss.
          </p>
        </div>
        <Badge variant="secondary">v1</Badge>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="freeText" className="text-sm font-medium">
              What are you testing?
            </label>
            <textarea
              id="freeText"
              value={freeText}
              onChange={(e) => setFreeText(e.target.value)}
              rows={4}
              placeholder="e.g. I'm testing the Login feature"
              className="rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>
          <Button
            type="button"
            variant="brand"
            className="gap-2 self-start"
            disabled={isAnalyzing}
            onClick={handleAnalyze}
          >
            <Wand2 className="size-4" />
            {isAnalyzing ? "Analyzing…" : "Analyze"}
          </Button>
        </CardContent>
      </Card>

      {preview && (
        <div className="flex flex-col gap-5">
          <Card className="border-dashed">
            <CardContent className="flex flex-col gap-2 p-5">
              {preview.matchedArtifact.type !== "none" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="success">
                    Matched {preview.matchedArtifact.type === "requirement" ? "Requirement" : "Ticket"}
                  </Badge>
                  <span className="text-sm font-medium">{preview.matchedArtifact.title}</span>
                  <Badge variant="outline">{preview.matchedArtifact.confidence} confidence</Badge>
                  <a
                    href={preview.matchedArtifact.type === "requirement" ? "/requirements" : "/tickets"}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    View <ExternalLink className="size-3" />
                  </a>
                </div>
              ) : (
                <Badge variant="secondary">No existing requirement/ticket matched — treated as a new feature</Badge>
              )}
              <p className="text-sm text-muted-foreground">{preview.matchedArtifact.reasoning}</p>
              <p className="text-sm">{preview.featureSummary}</p>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Generated Plan</h2>
            <Button type="button" variant="outline" size="sm" className="gap-2" disabled={busy !== null} onClick={handleCreateAll}>
              <Sparkles className="size-4" />
              {busy === "all" ? "Creating…" : "Create All"}
            </Button>
          </div>

          <SectionCard icon={<ListChecks className="size-4 text-muted-foreground" />} title="Test Scenarios">
            <BulletList items={preview.testScenarios} />
          </SectionCard>

          <SectionCard
            icon={<ListChecks className="size-4 text-muted-foreground" />}
            title={`Test Cases (~${preview.testCasesOutline.estimatedCount})`}
            action={
              created.testCases ? (
                <a href="/test-cases">
                  <Badge variant="success" className="gap-1">
                    Created <ExternalLink className="size-3" />
                  </Badge>
                </a>
              ) : (
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={handleCreateTestCases}>
                  {busy === "testCases" ? "Creating…" : "Create Test Cases"}
                </Button>
              )
            }
          >
            <BulletList items={preview.testCasesOutline.highlights} />
          </SectionCard>

          <SectionCard
            icon={<Database className="size-4 text-muted-foreground" />}
            title={`Test Data (~${preview.testDataOutline.estimatedCount} rows)`}
            action={
              created.testData ? (
                <a href="/test-data">
                  <Badge variant="success" className="gap-1">
                    Created <ExternalLink className="size-3" />
                  </Badge>
                </a>
              ) : (
                <div className="flex items-center gap-2">
                  <Select value={testDataFormat} onValueChange={(v) => setTestDataFormat(v as "JSON" | "CSV" | "SQL")}>
                    <SelectTrigger className="h-8 w-24 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="JSON">JSON</SelectItem>
                      <SelectItem value="CSV">CSV</SelectItem>
                      <SelectItem value="SQL">SQL</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={handleCreateTestData}>
                    {busy === "testData" ? "Creating…" : "Create Test Data"}
                  </Button>
                </div>
              )
            }
          >
            <BulletList items={preview.testDataOutline.highlights} />
          </SectionCard>

          <SectionCard
            icon={<Bot className="size-4 text-muted-foreground" />}
            title="Automation"
            action={
              created.automation ? (
                <a href="/automation">
                  <Badge variant="success" className="gap-1">
                    Created <ExternalLink className="size-3" />
                  </Badge>
                </a>
              ) : (
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={handleCreateAutomation}>
                  {busy === "automation" ? "Creating…" : "Create Automation Script"}
                </Button>
              )
            }
          >
            <p className="text-sm font-medium">{preview.automationOutline.title}</p>
            <BulletList items={preview.automationOutline.steps} />
            <p className="text-sm text-muted-foreground">Expected: {preview.automationOutline.expectedResult}</p>
          </SectionCard>

          {preview.apiTestsOutline.applicable && (
            <SectionCard
              icon={<Webhook className="size-4 text-muted-foreground" />}
              title="API Tests"
              action={
                created.apiTests ? (
                  <a href="/api-testing">
                    <Badge variant="success" className="gap-1">
                      Created <ExternalLink className="size-3" />
                    </Badge>
                  </a>
                ) : (
                  <Button size="sm" variant="outline" disabled={busy !== null} onClick={handleCreateApiTests}>
                    {busy === "apiTests" ? "Creating…" : "Create API Tests"}
                  </Button>
                )
              }
            >
              <BulletList items={preview.apiTestsOutline.highlights} />
            </SectionCard>
          )}

          <h2 className="text-sm font-semibold">Deeper Analysis</h2>

          <SectionCard icon={<Lightbulb className="size-4 text-muted-foreground" />} title="Exploratory Testing Ideas">
            <BulletList items={preview.exploratoryIdeas} />
          </SectionCard>

          <SectionCard icon={<ShieldAlert className="size-4 text-muted-foreground" />} title="Risks">
            {preview.risks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No specific risks flagged.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {preview.risks.map((r, i) => (
                  <li key={i} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={SEVERITY_VARIANT[r.severity] ?? "secondary"}>{r.severity}</Badge>
                      <span className="font-medium">{r.risk}</span>
                    </div>
                    <p className="pl-1 text-xs text-muted-foreground">{r.rationale}</p>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard icon={<ClipboardX className="size-4 text-muted-foreground" />} title="Missing Validations">
            <BulletList items={preview.missingValidations} />
          </SectionCard>

          <SectionCard icon={<RotateCcw className="size-4 text-muted-foreground" />} title="Regression Reminders">
            <BulletList items={preview.regressionReminders} />
          </SectionCard>
        </div>
      )}
    </div>
  );
}
