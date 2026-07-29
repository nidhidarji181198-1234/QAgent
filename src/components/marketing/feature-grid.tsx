import {
  FileText,
  Ticket,
  ClipboardList,
  FlaskConical,
  Bot,
  Webhook,
  Database,
  PlayCircle,
  Bug,
  ScanEye,
  Wand2,
  BarChart3,
  GraduationCap,
  Sparkles,
  LayoutTemplate,
  BookMarked,
  Store,
  type LucideIcon,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollReveal } from "@/components/marketing/scroll-reveal";

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

interface FeatureGroup {
  label: string;
  features: Feature[];
}

// Every module in the platform, grouped exactly as they appear in the app's own sidebar
// navigation (see src/lib/nav-config.ts) — same names, same icons, same grouping — so what a
// visitor sees here is exactly what they'll see once signed in, not marketing-only copy.
const FEATURE_GROUPS: FeatureGroup[] = [
  {
    label: "Plan",
    features: [
      {
        icon: FileText,
        title: "Requirements",
        description: "Turn raw specs, PDFs, or pasted text into structured requirements with AI-flagged ambiguities, edge cases, and acceptance criteria.",
      },
      {
        icon: Ticket,
        title: "Tickets",
        description: "Pull tickets from Jira or paste them directly — get functional impact analysis and suggested test coverage instantly.",
      },
      {
        icon: ClipboardList,
        title: "Test Planning",
        description: "AI-assisted test plans with scope, risk matrix, and entry/exit criteria for every release.",
      },
    ],
  },
  {
    label: "Build & Run",
    features: [
      {
        icon: FlaskConical,
        title: "Test Cases",
        description: "Generate manual and BDD test cases from any requirement or ticket, ready to review and push to your tracker.",
      },
      {
        icon: Bot,
        title: "Automation",
        description: "Convert test cases into runnable Playwright scripts — no boilerplate, no context-switching.",
      },
      {
        icon: Webhook,
        title: "API Testing",
        description: "Describe an endpoint in plain language and get a full set of API test cases in seconds.",
      },
      {
        icon: Database,
        title: "Test Data",
        description: "Generate realistic JSON, CSV, or SQL test datasets with genuine edge and boundary values.",
      },
      {
        icon: PlayCircle,
        title: "Execution",
        description: "Track manual and automated run results in one place, linked back to the test cases that produced them.",
      },
    ],
  },
  {
    label: "Quality",
    features: [
      {
        icon: Bug,
        title: "Bug Center",
        description: "Draft structured bug reports from raw notes or console errors, with AI-suggested root cause.",
      },
      {
        icon: ScanEye,
        title: "AI Inspector",
        description: "Point it at a URL and let it autonomously crawl your app, capturing evidence and flagging real UI and functional issues.",
      },
      {
        icon: Wand2,
        title: "AI QA Copilot",
        description: "Describe what you're testing in plain language — Copilot plans test scenarios, test cases, test data, automation, and API tests in one shot.",
      },
      {
        icon: BarChart3,
        title: "Reports",
        description: "Roll every module's activity into a single, real-time picture of your team's quality posture.",
      },
    ],
  },
  {
    label: "Grow",
    features: [
      {
        icon: GraduationCap,
        title: "Learning Hub",
        description: "AI-generated lessons and quizzes to help your team build QA skills as they work.",
      },
      {
        icon: Sparkles,
        title: "AI Playground",
        description: "Experiment with any connected AI provider or model directly, outside of a specific module.",
      },
      {
        icon: LayoutTemplate,
        title: "Templates",
        description: "Reusable checklists and test templates your whole team can build from.",
      },
      {
        icon: BookMarked,
        title: "Prompt Library",
        description: "Override the system prompt behind any AI-generating module to match your team's own standards.",
      },
      {
        icon: Store,
        title: "Marketplace",
        description: "Share and discover templates and prompts across the community.",
      },
    ],
  },
];

export function FeatureGrid() {
  let cardIndex = 0;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-12 px-6">
      {FEATURE_GROUPS.map((group) => (
        <div key={group.label}>
          <ScrollReveal>
            <p className="mb-5 text-xs font-semibold uppercase tracking-widest text-[var(--marketing-proof-muted)]">
              {group.label}
            </p>
          </ScrollReveal>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {group.features.map((feature) => {
              const delay = Math.min((cardIndex++ % 6) * 0.06, 0.3);
              return (
                <ScrollReveal key={feature.title} delay={delay}>
                  <Card className="marketing-card-hover h-full border-border/80">
                    <CardHeader>
                      <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-marketing-navy/10 text-marketing-navy">
                        <feature.icon className="size-5" />
                      </div>
                      <CardTitle>{feature.title}</CardTitle>
                      <CardDescription>{feature.description}</CardDescription>
                    </CardHeader>
                  </Card>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
