// Pull requests — the generic GitHub PR surface the IEP-as-Change view is skinned
// on, kept as the exemplar of the surface language. Themed around this repo so the
// list reads as a real project's open PRs. The prototype hard-coded GitHub's
// open-green / merged-purple / closed-red hexes; here each state / checks / review
// maps to a closed Badge tone, so nothing but tokens leaves this file.
import {
  CircleCheck,
  CircleDot,
  CircleX,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GitPullRequestDraft,
  type LucideIcon,
} from "lucide-react";
import type { BadgeTone } from "@/components/ui/badge";

export type PRState = "open" | "draft" | "merged" | "closed";
export type ChecksState = "passing" | "failing" | "pending";
export type ReviewState = "approved" | "changes" | "review" | "none";

export type PullRequest = {
  /** route slug — /pulls/<number> */
  number: number;
  title: string;
  state: PRState;
  author: string;
  authorInitials: string;
  /** human "opened N ago" / "merged N ago" tail (state-aware verb prefixed in UI) */
  ago: string;
  base: string;
  head: string;
  labels: string[];
  comments: number;
  checks: ChecksState | null;
  review: ReviewState;
  reviewers: { name: string; initials: string }[];
  assignees: { name: string; initials: string }[];
  milestone?: string;
  /** linked design-system tasks (the cross-link to the rest of the workspace) */
  linked?: number;
  commits: number;
  additions: number;
  deletions: number;
};

/** Per-state glyph + tone (GitHub's open/draft/merged/closed → the status scale). */
export const PR_STATE: Record<
  PRState,
  { icon: LucideIcon; label: string; verb: string; tone: BadgeTone }
> = {
  open: { icon: GitPullRequest, label: "Open", verb: "opened", tone: "ok" },
  draft: { icon: GitPullRequestDraft, label: "Draft", verb: "opened", tone: "neutral" },
  merged: { icon: GitMerge, label: "Merged", verb: "merged", tone: "info" },
  closed: { icon: GitPullRequestClosed, label: "Closed", verb: "closed", tone: "overdue" },
};

/** Per-checks-state glyph + tone (the small CI marker on a row). */
export const CHECKS: Record<ChecksState, { icon: LucideIcon; tone: BadgeTone; label: string }> = {
  passing: { icon: CircleCheck, tone: "ok", label: "All checks passed" },
  failing: { icon: CircleX, tone: "overdue", label: "Some checks failed" },
  pending: { icon: CircleDot, tone: "warning", label: "Checks pending" },
};

/** Per-review-state copy + tone for the row badge + the merge box. */
export const REVIEW: Record<ReviewState, { label: string; tone: BadgeTone } | null> = {
  approved: { label: "Approved", tone: "ok" },
  changes: { label: "Changes requested", tone: "overdue" },
  review: { label: "Review required", tone: "warning" },
  none: null,
};

export const getPull = (n: number) => PULLS.find((p) => p.number === n);

export const PULLS: PullRequest[] = [
  {
    number: 142,
    title: "messages-redesign: thread assembly + recipient fan-out",
    state: "open",
    author: "Adam S",
    authorInitials: "AS",
    ago: "3 hours ago",
    base: "main",
    head: "messages-redesign",
    labels: ["plugin:messages", "backend"],
    comments: 6,
    checks: "pending",
    review: "review",
    reviewers: [{ name: "Ada Reyes", initials: "AR" }, { name: "Liam Cho", initials: "LC" }],
    assignees: [{ name: "Adam S", initials: "AS" }],
    milestone: "Frontend (the UI phase)",
    linked: 3,
    commits: 8,
    additions: 642,
    deletions: 91,
  },
  {
    number: 137,
    title: "frontend-app-api: app-config extension overrides (app.extensions.<id>)",
    state: "open",
    author: "Eve Park",
    authorInitials: "EP",
    ago: "yesterday",
    base: "main",
    head: "feat/extension-overrides",
    labels: ["framework", "enhancement"],
    comments: 11,
    checks: "failing",
    review: "changes",
    reviewers: [{ name: "Noah Kim", initials: "NK" }],
    assignees: [{ name: "Eve Park", initials: "EP" }],
    commits: 5,
    additions: 318,
    deletions: 44,
  },
  {
    number: 136,
    title: "rights: add edge() builder for 3-valued policy composition",
    state: "draft",
    author: "Liam Cho",
    authorInitials: "LC",
    ago: "2 days ago",
    base: "main",
    head: "rights-edge",
    labels: ["package:rights"],
    comments: 2,
    checks: "pending",
    review: "none",
    reviewers: [],
    assignees: [{ name: "Liam Cho", initials: "LC" }],
    commits: 3,
    additions: 127,
    deletions: 12,
  },
  {
    number: 135,
    title: "config-schema: .floor() must tighten, never loosen (provenance kept)",
    state: "open",
    author: "Noah Kim",
    authorInitials: "NK",
    ago: "2 days ago",
    base: "main",
    head: "config-floor-guard",
    labels: ["framework", "security"],
    comments: 4,
    checks: "passing",
    review: "review",
    reviewers: [{ name: "Ada Reyes", initials: "AR" }, { name: "Adam S", initials: "AS" }],
    assignees: [{ name: "Noah Kim", initials: "NK" }],
    commits: 2,
    additions: 89,
    deletions: 23,
  },
  {
    number: 133,
    title: "dev-tools: QueryTracker — N+1 + EXPLAIN full-scan perf reviewer",
    state: "open",
    author: "Ada Reyes",
    authorInitials: "AR",
    ago: "4 days ago",
    base: "main",
    head: "perf-querytracker",
    labels: ["tooling", "enhancement"],
    comments: 8,
    checks: "passing",
    review: "approved",
    reviewers: [{ name: "Liam Cho", initials: "LC" }, { name: "Noah Kim", initials: "NK" }],
    assignees: [{ name: "Ada Reyes", initials: "AR" }],
    milestone: "Foundation hardening",
    commits: 6,
    additions: 411,
    deletions: 7,
  },
  {
    number: 132,
    title: "e2e: cross-role + realtime capstone (staff write → parent tab live)",
    state: "open",
    author: "Eve Park",
    authorInitials: "EP",
    ago: "5 days ago",
    base: "main",
    head: "e2e-realtime-capstone",
    labels: ["tests"],
    comments: 3,
    checks: "passing",
    review: "approved",
    reviewers: [{ name: "Adam S", initials: "AS" }],
    assignees: [{ name: "Eve Park", initials: "EP" }],
    commits: 4,
    additions: 256,
    deletions: 18,
  },
  {
    number: 131,
    title: "docs: bring CLAUDE.md current to the completed backend lift",
    state: "open",
    author: "Adam S",
    authorInitials: "AS",
    ago: "6 days ago",
    base: "main",
    head: "docs/claude-md-refresh",
    labels: ["docs"],
    comments: 1,
    checks: null,
    review: "none",
    reviewers: [],
    assignees: [],
    commits: 1,
    additions: 38,
    deletions: 52,
  },
  {
    number: 141,
    title: "Lift the iep backend (IEP doc + §300.321(a)(4) signing) — closes the cycle",
    state: "merged",
    author: "Adam S",
    authorInitials: "AS",
    ago: "last week",
    base: "main",
    head: "lift/iep-backend",
    labels: ["plugin:iep", "backend"],
    comments: 14,
    checks: "passing",
    review: "approved",
    reviewers: [{ name: "Ada Reyes", initials: "AR" }, { name: "Liam Cho", initials: "LC" }, { name: "Noah Kim", initials: "NK" }],
    assignees: [{ name: "Adam S", initials: "AS" }],
    commits: 12,
    additions: 1340,
    deletions: 96,
  },
  {
    number: 140,
    title: "Add the signature substrate to document (doc_signatures + signing)",
    state: "merged",
    author: "Liam Cho",
    authorInitials: "LC",
    ago: "last week",
    base: "main",
    head: "lift/doc-signatures",
    labels: ["plugin:document"],
    comments: 9,
    checks: "passing",
    review: "approved",
    reviewers: [{ name: "Adam S", initials: "AS" }],
    assignees: [{ name: "Liam Cho", initials: "LC" }],
    commits: 7,
    additions: 523,
    deletions: 31,
  },
  {
    number: 134,
    title: "backend-defaults: in-process realtime SSE bus (signal-only)",
    state: "closed",
    author: "Noah Kim",
    authorInitials: "NK",
    ago: "2 weeks ago",
    base: "main",
    head: "spike/sse-bus",
    labels: ["framework", "wontfix"],
    comments: 5,
    checks: "failing",
    review: "changes",
    reviewers: [{ name: "Ada Reyes", initials: "AR" }],
    assignees: [{ name: "Noah Kim", initials: "NK" }],
    commits: 9,
    additions: 287,
    deletions: 14,
  },
];

export const FOCUS_PR = PULLS[0];
