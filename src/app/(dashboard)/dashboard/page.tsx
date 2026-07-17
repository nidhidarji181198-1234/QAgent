import Link from "next/link";
import { ArrowUpRight, Bot, Bug, CheckCircle2, FlaskConical, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QAWorkflowOrbit } from "@/components/dashboard/qa-workflow-orbit";
import { TodayQAAssistant } from "@/components/dashboard/today-qa-assistant";
import { getDashboardStats, getTodayAssistantData } from "./actions";
import { listNotifications } from "@/lib/actions/notifications";
import { listProviders } from "@/app/(dashboard)/settings/ai-providers/actions";
import { timeAgo } from "@/lib/utils";

export default async function DashboardPage() {
  const [stats, activity, providers, todayData] = await Promise.all([
    getDashboardStats(),
    listNotifications(6),
    listProviders(),
    getTodayAssistantData(),
  ]);

  const providerConnected = providers.length > 0;

  const STATS = [
    {
      label: "Test Cases",
      value: stats.hasProject ? String(stats.testCaseCount) : "—",
      icon: FlaskConical,
      hint: stats.hasProject && stats.testCaseCount > 0 ? "Generated so far" : "No test cases yet",
    },
    {
      label: "Pass Rate",
      value: stats.hasProject && stats.passRate !== null ? `${stats.passRate}%` : "—",
      icon: CheckCircle2,
      hint: stats.hasProject && stats.passRate !== null ? "Across all recorded runs" : "No runs yet",
    },
    {
      label: "Open Bugs",
      value: stats.hasProject ? String(stats.openBugs) : "—",
      icon: Bug,
      hint: stats.hasProject && stats.openBugs > 0 ? "Needs attention" : "No open bugs",
    },
    {
      label: "Automation Scripts",
      value: stats.hasProject ? String(stats.automationScriptCount) : "—",
      icon: Bot,
      hint: stats.hasProject && stats.automationScriptCount > 0 ? "Playwright scripts" : "No scripts generated",
    },
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="text-sm text-muted-foreground">
            Here&apos;s the state of quality across your workspace.
          </p>
        </div>
        {!providerConnected && (
          <Button variant="brand" className="gap-2" asChild>
            <Link href="/settings/ai-providers">
              <Sparkles className="size-4" />
              Connect an AI provider
            </Link>
          </Button>
        )}
      </div>

      <TodayQAAssistant data={todayData} />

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
            {activity.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  {stats.hasProject
                    ? "Nothing yet — generate something in any module and it'll show up here."
                    : "No project yet — create one to get started."}
                </p>
                <Button variant="outline" size="sm" className="gap-1.5" asChild>
                  <Link href="/projects">
                    {stats.hasProject ? "Go to Projects" : "New Project"} <ArrowUpRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border">
                {activity.map((n) => (
                  <Link
                    key={n.id}
                    href={n.link ?? "#"}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-primary"
                  >
                    <span className="truncate">{n.message}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-3 p-5">
            <h2 className="text-sm font-semibold">AI Providers</h2>
            {providerConnected ? (
              <>
                <p className="text-sm text-muted-foreground">
                  {providers.length} provider{providers.length > 1 ? "s" : ""} connected. Manage
                  which model each module uses.
                </p>
                <Button size="sm" variant="outline" className="w-full" asChild>
                  <Link href="/settings/ai-providers">Manage AI Providers</Link>
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Bring your own OpenAI, Claude, Gemini, Grok, DeepSeek, Mistral, OpenRouter,
                  Ollama, or LM Studio key. We never bill you for AI usage.
                </p>
                <Button size="sm" className="w-full" asChild>
                  <Link href="/settings/ai-providers">Go to AI Settings</Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
