import { ArrowUpRight, Bot, Bug, CheckCircle2, FlaskConical, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QAWorkflowOrbit } from "@/components/dashboard/qa-workflow-orbit";

const STATS = [
  { label: "Test Coverage", value: "—", icon: FlaskConical, hint: "No test cases yet" },
  { label: "Pass Rate", value: "—", icon: CheckCircle2, hint: "No runs yet" },
  { label: "Open Bugs", value: "—", icon: Bug, hint: "No bugs logged" },
  { label: "Automation Scripts", value: "—", icon: Bot, hint: "No scripts generated" },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="text-sm text-muted-foreground">
            Here&apos;s the state of quality across your workspace.
          </p>
        </div>
        <Button variant="brand" className="gap-2">
          <Sparkles className="size-4" />
          Connect an AI provider
        </Button>
      </div>

      <Card className="overflow-hidden border-dashed">
        <CardContent className="flex flex-col items-center gap-2 py-10">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Quality Engineering Lifecycle
          </p>
          <QAWorkflowOrbit />
          <p className="max-w-md text-center text-sm text-muted-foreground">
            Every node is a workspace. Click one to start — AI reasons over the full chain,
            from requirement to release.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STATS.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight">{stat.value}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{stat.hint}</p>
              </div>
              <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <stat.icon className="size-4.5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Activity</h2>
              <Badge variant="secondary">Live</Badge>
            </div>
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
              <p className="text-sm text-muted-foreground">
                No activity yet. Create a project to get started.
              </p>
              <Button variant="outline" size="sm" className="gap-1.5">
                New Project <ArrowUpRight className="size-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-3 p-5">
            <h2 className="text-sm font-semibold">AI Providers</h2>
            <p className="text-sm text-muted-foreground">
              Bring your own OpenAI, Claude, Gemini, Grok, DeepSeek, Mistral, OpenRouter,
              Ollama, or LM Studio key. We never bill you for AI usage.
            </p>
            <Button size="sm" className="w-full">
              Go to AI Settings
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
