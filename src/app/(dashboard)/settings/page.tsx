import Link from "next/link";
import { Bell, Keyboard, Puzzle, Sparkles, Users, Palette } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const SETTINGS_SECTIONS = [
  {
    icon: Sparkles,
    title: "AI Providers",
    description: "Connect OpenAI, Claude, Gemini, and more. Assign models per module.",
    href: "/settings/ai-providers",
  },
  {
    icon: Palette,
    title: "Appearance",
    description: "Theme preferences.",
    href: "/settings/appearance",
  },
  {
    icon: Users,
    title: "Workspace & Members",
    description: "Organization name and who has access.",
    href: "/settings/workspace",
  },
  {
    icon: Puzzle,
    title: "Integrations",
    description: "Jira, Azure DevOps, Zoho, and GitHub connections.",
    href: "/settings/integrations",
  },
  {
    icon: Keyboard,
    title: "Keyboard Shortcuts",
    description: "Command palette and navigation shortcuts.",
    href: "/settings/keyboard-shortcuts",
  },
  {
    icon: Bell,
    title: "Notifications",
    description: "Control what triggers an in-app or email alert.",
    href: "/settings/notifications",
  },
];

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure your workspace, AI providers, and integrations.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {SETTINGS_SECTIONS.map((section) => (
          <Link key={section.title} href={section.href}>
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <section.icon className="size-4.5" />
                </div>
                <p className="text-sm font-semibold">{section.title}</p>
                <p className="text-xs text-muted-foreground">{section.description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
