import { Activity, BookOpen, ListChecks, Mail, Timer } from "lucide-react";
import type { NavSection } from "../components/shell/app-shell";

// Shared teacher-workspace nav. Each teacher route imports this; adding
// a new teacher surface is a one-line change here, not a drift-prone
// edit in N pages. (Caught when /teacher/students/[id], /teacher/log/behavior,
// and /teacher/invitations all silently dropped the Accommodations
// digest item from their nav.)

export const teacherNav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/teacher", label: "Today", icon: BookOpen },
      { href: "/teacher/feed", label: "Activity", icon: Activity },
      { href: "/teacher/messages", label: "Messages", icon: Mail },
      {
        href: "/teacher/accommodations",
        label: "Accommodations digest",
        icon: ListChecks,
      },
      { href: "/teacher/log/behavior", label: "Behavior log", icon: Timer },
    ],
  },
];
