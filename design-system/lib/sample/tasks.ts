// Case-management board — tasks grouped by stage. Ported from the prototype;
// fictional, ethics-compliant fixtures. Person-first throughout.

export type TaskColumn = "Backlog" | "In progress" | "In review" | "Done";

export type TaskTag =
  | "Plan"
  | "Evaluation"
  | "Meeting"
  | "Notice"
  | "504"
  | "Family"
  | "Compliance";

export type TaskPriority = "High" | "Medium" | "Low";

export type Task = {
  id: string;
  column: TaskColumn;
  title: string;
  description: string;
  tags: TaskTag[];
  priority: TaskPriority;
  assigneeId: string;
  studentRef?: string;
  due?: string; // ISO
  comments: number;
  attachments: number;
};

export const columns: TaskColumn[] = [
  "Backlog",
  "In progress",
  "In review",
  "Done",
];

// Only the staff referenced as assignees below — initials avatar + tooltip name.
export const assignees: Record<string, { initials: string; name: string }> = {
  ar: { initials: "AR", name: "Adam R." },
  dk: { initials: "DK", name: "Devon K." },
  mj: { initials: "MJ", name: "Marcus J." },
};

export const tasks: Task[] = [
  {
    id: "t-001",
    column: "Backlog",
    title: "Schedule annual plan review for Alex R.",
    description:
      "Propose two dates to family, confirm speech therapist availability, send team invite.",
    tags: ["Meeting", "Plan", "Family"],
    priority: "High",
    assigneeId: "ar",
    studentRef: "alex-r",
    due: "2026-05-19",
    comments: 3,
    attachments: 1,
  },
  {
    id: "t-002",
    column: "Backlog",
    title: "Re-evaluation packet for Kai W.",
    description:
      "Pull existing assessment data, identify gaps, draft team notice.",
    tags: ["Evaluation", "Plan"],
    priority: "Medium",
    assigneeId: "ar",
    studentRef: "kai-w",
    due: "2026-07-22",
    comments: 0,
    attachments: 0,
  },
  {
    id: "t-003",
    column: "Backlog",
    title: "504 plan annual check-in · Rae L.",
    description: "Confirm testing accommodations still match current need.",
    tags: ["504", "Family"],
    priority: "Low",
    assigneeId: "ar",
    studentRef: "rae-l",
    due: "2026-09-01",
    comments: 1,
    attachments: 0,
  },
  {
    id: "t-004",
    column: "Backlog",
    title: "Year-end compliance checklist sign-off",
    description:
      "Three flagged items: signature on Alex R., draft on Noah C., consent on Jordan P.",
    tags: ["Compliance"],
    priority: "Medium",
    assigneeId: "ar",
    due: "2026-05-30",
    comments: 0,
    attachments: 1,
  },
  {
    id: "t-005",
    column: "In progress",
    title: "Functional assessment for Jordan P.",
    description:
      "Three observation sessions complete; draft summary by Friday.",
    tags: ["Evaluation"],
    priority: "High",
    assigneeId: "dk",
    studentRef: "jordan-p",
    due: "2026-05-22",
    comments: 5,
    attachments: 2,
  },
  {
    id: "t-006",
    column: "In progress",
    title: "Draft plan for Noah C.",
    description:
      "First-year plan; team has weighed in. Send to family for review by Monday.",
    tags: ["Plan", "Notice"],
    priority: "High",
    assigneeId: "ar",
    studentRef: "noah-c",
    due: "2026-05-18",
    comments: 4,
    attachments: 1,
  },
  {
    id: "t-007",
    column: "In progress",
    title: "Quarterly progress note for Maria S.",
    description: "Bring in Sarah's running record. Move fluency goal up?",
    tags: ["Plan"],
    priority: "Medium",
    assigneeId: "ar",
    studentRef: "maria-s",
    due: "2026-05-28",
    comments: 2,
    attachments: 1,
  },
  {
    id: "t-008",
    column: "In review",
    title: "Notice of meeting · Theo B.",
    description: "Drafted; awaiting principal review before sending home.",
    tags: ["Notice", "Meeting"],
    priority: "Medium",
    assigneeId: "ar",
    studentRef: "theo-b",
    due: "2026-05-19",
    comments: 1,
    attachments: 0,
  },
  {
    id: "t-009",
    column: "In review",
    title: "Goal review draft · Inés D.",
    description: "Two new math goals proposed. Want second eyes from Sarah.",
    tags: ["Plan"],
    priority: "Low",
    assigneeId: "ar",
    studentRef: "ines-d",
    due: "2026-06-02",
    comments: 2,
    attachments: 0,
  },
  {
    id: "t-010",
    column: "Done",
    title: "Family meeting notice · Alex R.",
    description: "Sent. Family responded with date preference.",
    tags: ["Notice", "Family"],
    priority: "Medium",
    assigneeId: "ar",
    studentRef: "alex-r",
    comments: 2,
    attachments: 1,
  },
  {
    id: "t-011",
    column: "Done",
    title: "Behavior log compiled · Theo B.",
    description: "Marcus delivered. Reset-room visits down 75%.",
    tags: ["Evaluation"],
    priority: "Low",
    assigneeId: "mj",
    studentRef: "theo-b",
    comments: 1,
    attachments: 1,
  },
  {
    id: "t-012",
    column: "Done",
    title: "Consent forms received · Jordan P.",
    description: "Foster parent dropped off in person. Filed.",
    tags: ["Family", "Compliance"],
    priority: "High",
    assigneeId: "ar",
    studentRef: "jordan-p",
    comments: 0,
    attachments: 2,
  },
];
