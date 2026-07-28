import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  FolderKanban,
  FileText,
  Ticket,
  ClipboardList,
  FlaskConical,
  Bot,
  Webhook,
  Database,
  PlayCircle,
  Bug,
  BarChart3,
  GraduationCap,
  Sparkles,
  LayoutTemplate,
  BookMarked,
  Store,
  Settings,
  ScanEye,
  Wand2,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export const NAV_SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Projects", href: "/projects", icon: FolderKanban },
    ],
  },
  {
    label: "Plan",
    items: [
      { label: "Requirements", href: "/requirements", icon: FileText },
      { label: "Tickets", href: "/tickets", icon: Ticket },
      { label: "Test Planning", href: "/test-planning", icon: ClipboardList },
    ],
  },
  {
    label: "Build & Run",
    items: [
      { label: "Test Cases", href: "/test-cases", icon: FlaskConical },
      { label: "Automation", href: "/automation", icon: Bot },
      { label: "API Testing", href: "/api-testing", icon: Webhook },
      { label: "Test Data", href: "/test-data", icon: Database },
      { label: "Execution", href: "/execution", icon: PlayCircle },
    ],
  },
  {
    label: "Quality",
    items: [
      { label: "Bug Center", href: "/bugs", icon: Bug },
      { label: "AI Inspector", href: "/inspector", icon: ScanEye },
      { label: "AI QA Copilot", href: "/copilot", icon: Wand2 },
      { label: "Reports", href: "/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Grow",
    items: [
      { label: "Learning Hub", href: "/learning", icon: GraduationCap },
      { label: "AI Playground", href: "/playground", icon: Sparkles },
      { label: "Templates", href: "/templates", icon: LayoutTemplate },
      { label: "Prompt Library", href: "/prompts", icon: BookMarked },
      { label: "Marketplace", href: "/marketplace", icon: Store },
    ],
  },
  {
    label: "System",
    items: [{ label: "Settings", href: "/settings", icon: Settings }],
  },
];

export const QA_WORKFLOW_NODES = [
  { key: "requirements", label: "Requirement Analysis", href: "/requirements" },
  { key: "tickets", label: "Ticket Analysis", href: "/tickets" },
  { key: "planning", label: "Test Planning", href: "/test-planning" },
  { key: "test-cases", label: "Test Case Design", href: "/test-cases" },
  { key: "test-data", label: "Test Data", href: "/test-data" },
  { key: "automation", label: "Automation", href: "/automation" },
  { key: "execution", label: "Execution", href: "/execution" },
  { key: "bugs", label: "Bug Analysis", href: "/bugs" },
  { key: "reporting", label: "Reporting", href: "/reports" },
] as const;
