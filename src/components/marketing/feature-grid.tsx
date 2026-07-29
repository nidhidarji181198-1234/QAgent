import { FileText, Ticket, FlaskConical, Bot, Bug, BarChart3, type LucideIcon } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollReveal } from "@/components/marketing/scroll-reveal";

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

// Vocabulary drawn from the product's own module names (see src/lib/nav-config.ts) for
// consistency with the authenticated app, rather than invented marketing-only terms.
const FEATURES: Feature[] = [
  {
    icon: FileText,
    title: "Requirement Analysis",
    description: "Turn raw specs, PDFs, or pasted text into structured requirements with AI-flagged ambiguities and edge cases.",
  },
  {
    icon: Ticket,
    title: "Ticket Intelligence",
    description: "Pull tickets from Jira or paste them directly — get impact analysis and suggested test coverage instantly.",
  },
  {
    icon: FlaskConical,
    title: "Test Case Design",
    description: "Generate manual and BDD test cases from any requirement or ticket, ready to review and push to your tracker.",
  },
  {
    icon: Bot,
    title: "Automation Studio",
    description: "Convert test cases into runnable Playwright scripts — no boilerplate, no context-switching.",
  },
  {
    icon: Bug,
    title: "Bug Intelligence",
    description: "Draft structured bug reports from raw notes or console errors, with AI-suggested root cause.",
  },
  {
    icon: BarChart3,
    title: "Reporting",
    description: "Roll every module's activity into a single, real-time picture of your quality posture.",
  },
];

export function FeatureGrid() {
  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 px-6 sm:grid-cols-2 lg:grid-cols-3">
      {FEATURES.map((feature, i) => (
        <ScrollReveal key={feature.title} delay={i * 0.08}>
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
      ))}
    </div>
  );
}
