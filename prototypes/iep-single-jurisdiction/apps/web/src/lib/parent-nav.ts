import type { FamilyNavItem } from "../components/shell/family-shell";

// Shared family-portal nav. Each parent route imports this; adding a
// new family-facing surface is a one-line change here, not a
// drift-prone edit in N pages.
//
// "What's new" sits between "Home" and "The plan" so the feed of recent
// team actions is high in the scan order — a guardian opening the
// portal sees both their landing summary AND a one-tap way to catch up
// on anything the team has logged since their last visit.

export const parentNav: FamilyNavItem[] = [
  { href: "/parent", label: "Home" },
  { href: "/parent/feed", label: "What's new" },
  { href: "/parent/plan", label: "The plan" },
  { href: "/parent/progress", label: "How it's going" },
  { href: "/parent/meetings", label: "Meetings" },
  { href: "/parent/consents", label: "Permissions" },
  { href: "/parent/messages", label: "Messages" },
  { href: "/parent/records-request", label: "Records" },
];
