import { Activity, ClipboardCheck, Mail, ScrollText } from "lucide-react";
import type { NavSection } from "../components/shell/app-shell";

// Shared specialist sidebar nav. Mirrors lib/admin-nav,
// lib/case-manager-nav, lib/teacher-nav, lib/parent-nav — adding a new
// specialist surface is a one-line change here, not a drift-prone edit
// in N pages. (Caught when /specialist/evaluations/[id] + its REED and
// assessments children all silently dropped the REED queue nav item.)

export const specialistNav: NavSection[] = [
  {
    title: "Workspace",
    items: [
      { href: "/specialist", label: "Evaluation queue", icon: ClipboardCheck },
      { href: "/specialist/reed-queue", label: "REED queue", icon: ScrollText },
      { href: "/specialist/feed", label: "Activity", icon: Activity },
      { href: "/specialist/messages", label: "Messages", icon: Mail },
    ],
  },
];
