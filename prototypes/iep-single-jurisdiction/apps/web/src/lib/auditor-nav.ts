import { Activity, Mail, ScrollText, Users } from "lucide-react";
import type { NavSection } from "../components/shell/app-shell";

// Shared auditor sidebar nav. Mirrors lib/admin-nav,
// lib/case-manager-nav, lib/specialist-nav, lib/teacher-nav,
// lib/parent-nav. (Caught when /audit/actor/[id] and
// /audit/resource/[kind]/[id] silently dropped the Actors nav item.)

export const auditorNav: NavSection[] = [
  {
    title: "Audit",
    items: [
      { href: "/audit", label: "Audit log", icon: ScrollText },
      { href: "/audit/actors", label: "Actors", icon: Users },
      { href: "/audit/feed", label: "Activity", icon: Activity },
      { href: "/audit/messages", label: "Messages", icon: Mail },
    ],
  },
];
