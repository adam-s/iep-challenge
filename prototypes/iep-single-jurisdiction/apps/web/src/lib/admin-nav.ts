import {
  Accessibility,
  Activity,
  BookOpen,
  CalendarRange,
  ClipboardList,
  FileSearch,
  GitBranch,
  Home,
  LayoutDashboard,
  Mail,
  Mailbox,
  Network,
  Scale,
  ShieldCheck,
  Sword,
  UserPlus,
  Users,
  Workflow,
} from "lucide-react";
import type { NavSection } from "../components/shell/app-shell";

// Shared admin sidebar nav. Imported by every admin route's page so
// adding a new district-lens surface is a one-line change here, not a
// drift-prone edit in N pages.

export const adminNav: NavSection[] = [
  {
    title: "District lens",
    items: [
      { href: "/admin/feed", label: "Activity", icon: Activity },
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/students", label: "Students", icon: Users },
      { href: "/admin/families", label: "Families", icon: Home },
      { href: "/admin/caseloads", label: "Caseloads", icon: Scale },
      { href: "/admin/compliance", label: "Compliance", icon: ShieldCheck },
      { href: "/admin/iep-completeness", label: "IEP completeness", icon: ClipboardList },
      { href: "/admin/surrogate", label: "Surrogate queue", icon: UserPlus },
      { href: "/admin/section-504", label: "§504 plans", icon: Accessibility },
      { href: "/admin/section-504/safeguards-coverage", label: "§504 safeguards", icon: ShieldCheck },
      { href: "/admin/calendar", label: "Calendar", icon: CalendarRange },
      { href: "/admin/pipeline", label: "Eval pipeline", icon: GitBranch },
      { href: "/admin/pwns", label: "PWN queue", icon: Mailbox },
      { href: "/admin/messages", label: "Messages", icon: Mail },
      { href: "/admin/records-requests", label: "Records queue", icon: FileSearch },
      { href: "/admin/due-process", label: "Due process", icon: Sword },
      { href: "/admin/graph", label: "Rights graph", icon: Network },
      { href: "/admin/machine", label: "State machines", icon: Workflow },
    ],
  },
  {
    title: "Law",
    items: [
      { href: "/regulations", label: "Regulations", icon: BookOpen },
    ],
  },
];
