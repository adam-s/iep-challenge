import {
  Activity,
  BookOpen,
  CalendarRange,
  Eye,
  Flag,
  LayoutGrid,
  Mail,
} from "lucide-react";
import type { NavSection } from "../components/shell/app-shell";

// Shared case-manager sidebar nav. Imported by every case-manager
// route's page so adding a new persona-level surface is a one-line
// change here, not a drift-prone edit in N pages. Mirrors lib/admin-nav.ts
// and lib/parent-nav.ts.

export const caseManagerNav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/case-manager", label: "Caseload", icon: LayoutGrid },
      { href: "/case-manager/feed", label: "Activity", icon: Activity },
      { href: "/case-manager/meetings", label: "Meetings", icon: CalendarRange },
      { href: "/case-manager/messages", label: "Messages", icon: Mail },
      { href: "/case-manager/flagged-goals", label: "Flagged goals", icon: Flag },
      { href: "/case-manager/observations", label: "Observations", icon: Eye },
    ],
  },
  {
    title: "Law",
    items: [
      { href: "/regulations", label: "Regulations", icon: BookOpen },
    ],
  },
];
