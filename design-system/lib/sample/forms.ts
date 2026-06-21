// Sample data for the Forms surface — the form-type catalog plus the option
// lists the example modals draw from (staff, students, service types). All
// fictional fixtures; person-first names, no real student data.

import type { LucideIcon } from "lucide-react";
import {
  CalendarPlus,
  UserPlus,
  Clock,
  NotebookPen,
} from "lucide-react";

export type FormKind = "event" | "contact" | "service" | "progress-note";

export type FormType = {
  kind: FormKind;
  icon: LucideIcon;
  title: string;
  description: string;
  triggerLabel: string;
};

// The catalog rendered as the grid of cards. Order is the display order.
export const formTypes: FormType[] = [
  {
    kind: "event",
    icon: CalendarPlus,
    title: "New event",
    description:
      "Schedule an IEP meeting, evaluation block, or family conference — invite the team without leaving the page.",
    triggerLabel: "New event",
  },
  {
    kind: "contact",
    icon: UserPlus,
    title: "New contact",
    description:
      "Add a parent, outside provider, or advocate to a student's circle, with role and preferred-language details.",
    triggerLabel: "Add contact",
  },
  {
    kind: "service",
    icon: Clock,
    title: "Log service minutes",
    description:
      "Record a delivered service against a student's minutes commitment — the modal keeps the goal in view.",
    triggerLabel: "Log minutes",
  },
  {
    kind: "progress-note",
    icon: NotebookPen,
    title: "Progress note",
    description:
      "Capture a quick observation tied to a goal and data source, ready to roll into the next progress report.",
    triggerLabel: "Write note",
  },
];

// Relational option lists the modals select from.
export const staffOptions = [
  "Casey Liu · Case manager",
  "Sam Davies · SPED teacher",
  "Dr. Priya Chen · School psychologist",
  "Maria Flores · Speech-language pathologist",
  "Avery Singh · Administrator",
];

export const studentOptions = [
  "Alex Rivera · Grade 3 · Room 14",
  "Jordan Kim · Grade 5 · Room 22",
  "Taylor Brooks · Grade 4 · Room 9",
  "Devon Carter · Grade 2 · Room 6",
];

export const serviceTypeOptions = [
  "Specialized academic instruction",
  "Speech-language therapy",
  "Occupational therapy",
  "Counseling (DIS)",
  "Resource support",
];

export const eventTypeOptions = [
  "IEP meeting",
  "Annual review",
  "Evaluation block",
  "Family conference",
  "Manifestation determination",
];

export const contactRoleOptions = [
  "Parent / guardian",
  "Outside provider",
  "Advocate",
  "Interpreter",
  "Surrogate parent",
];

export const languageOptions = [
  "English",
  "Spanish",
  "Mandarin",
  "Vietnamese",
  "Tagalog",
];

export const goalOptions = [
  "Reading · oral reading fluency",
  "Math · multi-digit operations",
  "Written expression · sentence construction",
  "Social-emotional · self-regulation",
];

export const dataSourceOptions = [
  "AIMSweb Plus · CBM-R",
  "Curriculum-based probe",
  "Work sample",
  "Direct observation",
  "Teacher rating",
];
