// Workspace "views" — the ClickUp-style view archetypes (list · board · table ·
// matrix · calendar · timesheet · dashboard · inbox · chat · task detail), folded
// in from the proto-dashboard and re-grounded on the design system. The prototype
// painted these in a 6-colour rainbow (status/priority/team tag tints + raw hex);
// here every signal maps to a closed Badge/Card tone or a chart token, so the
// whole gallery reads in the single-accent editorial language. Generic project-
// management content (the demos aren't the IEP domain) — kept deliberately plain.
import type { BadgeTone } from "@/components/ui/badge";

// ── shared vocabularies ───────────────────────────────────────────────────────

export type TaskStatus = "todo" | "progress" | "review" | "done" | "blocked";
export const TASK_STATUS: Record<TaskStatus, { label: string; tone: BadgeTone; dot: string }> = {
  todo: { label: "To do", tone: "neutral", dot: "bg-muted-foreground" },
  progress: { label: "In progress", tone: "info", dot: "bg-status-info" },
  review: { label: "In review", tone: "warning", dot: "bg-status-warning" },
  done: { label: "Complete", tone: "ok", dot: "bg-status-ok" },
  blocked: { label: "Blocked", tone: "overdue", dot: "bg-status-overdue" },
};
export const STATUS_ORDER: TaskStatus[] = ["todo", "progress", "review", "done", "blocked"];

export type Priority = "urgent" | "high" | "normal" | "low";
export const PRIORITY: Record<Priority, { label: string; tone: BadgeTone; flag: string }> = {
  urgent: { label: "Urgent", tone: "overdue", flag: "text-status-overdue-fg" },
  high: { label: "High", tone: "warning", flag: "text-status-warning-fg" },
  normal: { label: "Normal", tone: "info", flag: "text-status-info-fg" },
  low: { label: "Low", tone: "neutral", flag: "text-muted-foreground" },
};

export type Person = { name: string; initials: string };
export const people: Record<string, Person> = {
  mia: { name: "Mia Rivera", initials: "MR" },
  owen: { name: "Owen Park", initials: "OP" },
  tara: { name: "Tara Quinn", initials: "TQ" },
  dean: { name: "Dean Patel", initials: "DP" },
  nora: { name: "Nora Vance", initials: "NV" },
  kai: { name: "Kai Brooks", initials: "KB" },
  mara: { name: "Mara Lin", initials: "ML" },
  cole: { name: "Cole Reed", initials: "CR" },
  asha: { name: "Asha Devi", initials: "AD" },
};

// ── tasks (list · board · table) ────────────────────────────────────────────────

export type Task = {
  id: string;
  name: string;
  status: TaskStatus;
  assigneeIds: string[];
  priority: Priority;
  team: string;
  due?: string; // human display ("Jun 24")
  comments?: number;
  subtasks?: number;
  /** workflow stage label, for the table view */
  stage?: string;
};

export const tasks: Task[] = [
  { id: "t1", name: "Social campaign", status: "done", assigneeIds: ["mia"], priority: "low", team: "Design", due: "May 18", comments: 2 },
  { id: "t2", name: "Website assets", status: "done", assigneeIds: ["owen"], priority: "urgent", team: "PMM", subtasks: 2, stage: "Shipped", due: "May 20" },
  { id: "t3", name: "Mobile assets", status: "done", assigneeIds: ["tara"], priority: "normal", team: "Design", stage: "Shipped" },
  { id: "t4", name: "Market research analysis", status: "progress", assigneeIds: ["dean"], priority: "high", team: "Agent", stage: "Discovery", due: "Jun 24", comments: 4 },
  { id: "t5", name: "Competitor benchmarking", status: "progress", assigneeIds: ["nora", "kai"], priority: "normal", team: "PMM", subtasks: 1, stage: "Discovery" },
  { id: "t6", name: "Brand positioning strategy", status: "progress", assigneeIds: ["mara", "cole", "asha"], priority: "high", team: "Content", subtasks: 5, stage: "Drafting", due: "Jun 30", comments: 7 },
  { id: "t7", name: "Pricing-page rewrite", status: "review", assigneeIds: ["cole"], priority: "high", team: "Web", stage: "Review", due: "Jun 19", comments: 3 },
  { id: "t8", name: "Customer interviews round 2", status: "review", assigneeIds: ["nora"], priority: "normal", team: "PMM", stage: "Review" },
  { id: "t9", name: "Launch checklist", status: "todo", assigneeIds: ["owen", "mia"], priority: "urgent", team: "PMM", stage: "Backlog", due: "Jul 3" },
  { id: "t10", name: "SEO audit", status: "todo", assigneeIds: ["kai"], priority: "low", team: "Web", stage: "Backlog" },
  { id: "t11", name: "Analytics instrumentation", status: "blocked", assigneeIds: ["dean"], priority: "high", team: "Agent", stage: "Blocked", due: "Jun 17", comments: 5 },
];

export const tasksByStatus = (s: TaskStatus) => tasks.filter((t) => t.status === s);
export const personList = (ids: string[]) => ids.map((id) => people[id]).filter(Boolean);

// ── list-assignee (weekly updates, grouped by owner) ──────────────────────────

export type Update = {
  id: string;
  title: string;
  ownerId: string;
  status: TaskStatus;
  detail: string;
  when: string;
};
export const updates: Update[] = [
  { id: "u1", title: "Shipped the new pricing page", ownerId: "cole", status: "done", detail: "Live in production; monitoring conversion.", when: "Jun 12" },
  { id: "u2", title: "Interviews scheduled", ownerId: "nora", status: "progress", detail: "6 of 8 booked for next week.", when: "Jun 12" },
  { id: "u3", title: "Positioning draft v2", ownerId: "mara", status: "review", detail: "Sent to leadership for a read.", when: "Jun 11" },
  { id: "u4", title: "Instrumentation blocked on schema", ownerId: "dean", status: "blocked", detail: "Waiting on the events table to land.", when: "Jun 11" },
  { id: "u5", title: "Launch checklist drafted", ownerId: "owen", status: "todo", detail: "First pass; needs owners per line.", when: "Jun 10" },
];

// ── matrix (decision priority — department × impact / effort / urgency) ────────

export type Rating = "high" | "medium" | "low";
export const RATING: Record<Rating, { label: string; tone: BadgeTone; bar: string }> = {
  high: { label: "High", tone: "overdue", bar: "bg-status-overdue" },
  medium: { label: "Medium", tone: "warning", bar: "bg-status-warning" },
  low: { label: "Low", tone: "ok", bar: "bg-status-ok" },
};
export type MatrixRow = { initiative: string; dept: string; impact: Rating; effort: Rating; urgency: Rating };
export const matrixRows: MatrixRow[] = [
  { initiative: "Self-serve onboarding", dept: "Product", impact: "high", effort: "medium", urgency: "high" },
  { initiative: "Pricing experiment", dept: "Growth", impact: "high", effort: "low", urgency: "high" },
  { initiative: "Design-system v2", dept: "Design", impact: "medium", effort: "high", urgency: "medium" },
  { initiative: "Docs refresh", dept: "Content", impact: "low", effort: "low", urgency: "low" },
  { initiative: "SOC 2 readiness", dept: "Platform", impact: "high", effort: "high", urgency: "medium" },
  { initiative: "Mobile parity", dept: "Engineering", impact: "medium", effort: "high", urgency: "low" },
];

// ── editorial (content calendar) ─────────────────────────────────────────────────

export type EditorialRow = {
  title: string;
  channel: "Blog" | "Email" | "Video";
  ownerId: string;
  status: TaskStatus;
  due: string;
  publish: string;
  priority: Priority;
};
export const editorialGroups: { stage: string; rows: EditorialRow[] }[] = [
  {
    stage: "To do",
    rows: [
      { title: "Q3 launch announcement", channel: "Blog", ownerId: "mara", status: "todo", due: "Jun 24", publish: "Jul 1", priority: "high" },
      { title: "Onboarding drip — email 3", channel: "Email", ownerId: "owen", status: "progress", due: "Jun 20", publish: "Jun 28", priority: "normal" },
    ],
  },
  {
    stage: "Research",
    rows: [
      { title: "Customer story: Northwind", channel: "Video", ownerId: "nora", status: "review", due: "Jun 18", publish: "Jun 30", priority: "normal" },
      { title: "State-of-IEP-tools report", channel: "Blog", ownerId: "cole", status: "todo", due: "Jul 8", publish: "Jul 22", priority: "low" },
    ],
  },
];

// ── calendar (planner week) ────────────────────────────────────────────────────

export type CalEvent = { id: string; title: string; day: number; start: number; end: number; tone: BadgeTone };
export const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dayDates = [25, 26, 27, 28, 29, 30, 31]; // week of May 25
export const calendarHours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
export const calendarEvents: CalEvent[] = [
  { id: "e1", title: "Standup", day: 0, start: 9, end: 9.5, tone: "info" },
  { id: "e2", title: "Pricing review", day: 0, start: 11, end: 12, tone: "warning" },
  { id: "e3", title: "1:1 — Nora", day: 1, start: 10, end: 10.5, tone: "neutral" },
  { id: "e4", title: "Launch sync", day: 1, start: 13, end: 14.5, tone: "info" },
  { id: "e5", title: "Content workshop", day: 2, start: 9.5, end: 11, tone: "ok" },
  { id: "e6", title: "Interviews", day: 3, start: 10, end: 12, tone: "info" },
  { id: "e7", title: "Deep work — positioning", day: 3, start: 14, end: 16, tone: "neutral" },
  { id: "e8", title: "Demo day", day: 4, start: 11, end: 12.5, tone: "warning" },
];
export const planningBacklog = [
  { id: "p1", title: "Reply to launch thread", priority: "high" as Priority },
  { id: "p2", title: "Review SEO audit", priority: "low" as Priority },
  { id: "p3", title: "Approve interview script", priority: "normal" as Priority },
];

// ── timesheet (time tracking) ────────────────────────────────────────────────────

export type TimeRow = { task: string; project: string; hours: (number | null)[] }; // Mon..Fri
export const timesheet: TimeRow[] = [
  { task: "Pricing-page rewrite", project: "Website", hours: [2, 3, 1.5, null, null] },
  { task: "Customer interviews", project: "Research", hours: [null, 1, 2, 2, null] },
  { task: "Positioning strategy", project: "Brand", hours: [1, 1, 2, 3, 2] },
  { task: "Launch checklist", project: "GTM", hours: [null, null, 1, 1, 2] },
];
export const timeEntries = [
  { id: "te1", task: "Pricing-page rewrite", when: "Today · 9:10 am", dur: "1h 30m", billable: true },
  { id: "te2", task: "Customer interviews", when: "Today · 11:00 am", dur: "45m", billable: true },
  { id: "te3", task: "Standup", when: "Today · 8:30 am", dur: "20m", billable: false },
];

// ── dashboard (PM overview) ──────────────────────────────────────────────────────

export const dashboardMetrics = [
  { label: "In flight", value: 12, sub: "across 4 projects" },
  { label: "Due this week", value: 5, sub: "2 at risk", tone: "warning" as const },
  { label: "Completed", value: 28, sub: "this month", tone: "ok" as const },
  { label: "Blocked", value: 1, sub: "needs a decision", tone: "overdue" as const },
];
// Donut — segments keyed to chart tokens (no raw hex; chart-1..4 are the editorial sequence).
export const flightDonut = [
  { label: "On track", value: 7, chart: 1 },
  { label: "At risk", value: 3, chart: 2 },
  { label: "Blocked", value: 1, chart: 4 },
  { label: "Done", value: 1, chart: 3 },
];
export const assigneeLoad = [
  { id: "mara", open: 5 },
  { id: "nora", open: 4 },
  { id: "cole", open: 3 },
  { id: "dean", open: 3 },
  { id: "owen", open: 2 },
];
export const reviewQueue = [
  { id: "r1", title: "Positioning draft v2", ownerId: "mara", when: "2h ago" },
  { id: "r2", title: "Pricing-page rewrite", ownerId: "cole", when: "yesterday" },
  { id: "r3", title: "Interview script", ownerId: "nora", when: "yesterday" },
];

// ── inbox (notifications) ────────────────────────────────────────────────────────

export type Notification = {
  id: string;
  kind: "mention" | "assigned" | "comment" | "status" | "due";
  title: string;
  source: string;
  when: string;
  day: "Today" | "Last 7 days";
  unread?: boolean;
};
export const notifications: Notification[] = [
  { id: "n1", kind: "mention", title: "Mara Lin mentioned you on Brand positioning strategy", source: "Brand · Content", when: "9:14 am", day: "Today", unread: true },
  { id: "n2", kind: "assigned", title: "You were assigned Launch checklist", source: "GTM · PMM", when: "8:40 am", day: "Today", unread: true },
  { id: "n3", kind: "status", title: "Pricing-page rewrite moved to In review", source: "Website · Web", when: "Yesterday", day: "Last 7 days" },
  { id: "n4", kind: "comment", title: "Nora Vance commented on Customer interviews", source: "Research · PMM", when: "Mon", day: "Last 7 days" },
  { id: "n5", kind: "due", title: "Analytics instrumentation is overdue", source: "Platform · Agent", when: "Mon", day: "Last 7 days" },
];

// ── chat (channel) ───────────────────────────────────────────────────────────────

export type ChatMessage = {
  id: string;
  authorId?: string;
  bot?: boolean;
  when: string;
  body: string;
  day: string;
};
export const chatChannel = { name: "launch-room", topic: "Q3 launch coordination" };
export const chatMessages: ChatMessage[] = [
  { id: "m1", authorId: "owen", when: "9:02 am", body: "Pricing page is in review — Cole, can you take a look before EOD?", day: "Today" },
  { id: "m2", authorId: "cole", when: "9:08 am", body: "On it. Will leave comments by lunch.", day: "Today" },
  { id: "m3", bot: true, when: "9:10 am", body: "Summary: 3 launch tasks are due this week. 1 is blocked (analytics instrumentation). Want me to draft a nudge to @Dean?", day: "Today" },
  { id: "m4", authorId: "mara", when: "9:21 am", body: "Yes please. And let's move the demo-day prep earlier — Thursday is tight.", day: "Today" },
];

// ── task detail ──────────────────────────────────────────────────────────────────

export const taskDetail = {
  id: "t6",
  name: "Brand positioning strategy",
  status: "progress" as TaskStatus,
  priority: "high" as Priority,
  team: "Content",
  ownerId: "mara",
  due: "Jun 30",
  description:
    "Define the positioning narrative for the Q3 launch: the one-line promise, the three proof pillars, and the competitive frame. Output is a one-pager the whole GTM team aligns on.",
  subtasks: [
    { id: "s1", name: "Audit current messaging", done: true, ownerId: "mara" },
    { id: "s2", name: "Competitive teardown", done: true, ownerId: "nora" },
    { id: "s3", name: "Draft the one-pager", done: false, ownerId: "mara" },
    { id: "s4", name: "Leadership review", done: false, ownerId: "cole" },
    { id: "s5", name: "Socialize to GTM", done: false, ownerId: "owen" },
  ],
  activity: [
    { id: "a1", actor: "Mara Lin", verb: "moved this to", object: "In progress", when: "2h ago", tone: "info" as const },
    { id: "a2", actor: "Nora Vance", verb: "completed", object: "Competitive teardown", when: "yesterday", tone: "ok" as const },
    { id: "a3", actor: "Cole Reed", verb: "was assigned", object: "Leadership review", when: "Mon", tone: "default" as const },
  ],
};
