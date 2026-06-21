// Wired probes — the domain equivalent of "connected devices" on a hospital
// ICU dashboard. A probe is a real assessment instrument bound to a goal:
// curriculum-based measurement, behavior rating, articulation log, etc.
// Names are grounded in actual special-ed practice (DIBELS, AIMSweb,
// easyCBM, DBR-SIS) so the screen reads as the real thing without
// claiming we ship those integrations.

import {
  Activity,
  BookOpen,
  Calculator,
  ClipboardList,
  Footprints,
  MessageCircle,
  Sparkles,
  TimerReset,
} from "lucide-react";
import type { ComponentType } from "react";

export type ProbeCategory =
  | "academic-reading"
  | "academic-math"
  | "behavior"
  | "speech-language"
  | "motor"
  | "service-delivery"
  | "other";

export type Probe = {
  id: string;
  studentId: string;
  name: string;
  vendor: string; // "AIMSweb Plus", "easyCBM", "in-house"
  probeId: string; // serial-number analogue
  category: ProbeCategory;
  cadence: "daily" | "weekly" | "biweekly" | "monthly";
  boundGoalLabel: string; // e.g. "Goal #2 — reading fluency"
  connected: boolean;
  latestValue: string; // formatted (e.g. "62 WCPM")
  latestAt: string; // ISO datetime
  trend: number[]; // ~12 weeks of values, for sparklines
  tone: "good" | "warn" | "abnormal" | "muted";
  note?: string;
};

const icons: Record<ProbeCategory, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  "academic-reading": BookOpen,
  "academic-math": Calculator,
  behavior: ClipboardList,
  "speech-language": MessageCircle,
  motor: Footprints,
  "service-delivery": TimerReset,
  other: Activity,
};

export function probeIcon(category: ProbeCategory) {
  return icons[category] ?? Sparkles;
}

const tints: Record<ProbeCategory, string> = {
  "academic-reading": "#eef0fb", // indigo tint
  "academic-math": "#f0eff8",
  behavior: "#f6efec",
  "speech-language": "#eaf2f0",
  motor: "#f3f1e9",
  "service-delivery": "#eef1ef",
  other: "#f4f4f7",
};

export function probeTint(category: ProbeCategory) {
  return tints[category] ?? "#f4f4f7";
}

const ink: Record<ProbeCategory, string> = {
  "academic-reading": "#3a3f72",
  "academic-math": "#4a3a72",
  behavior: "#724a3a",
  "speech-language": "#2f5a4a",
  motor: "#6a5a2a",
  "service-delivery": "#3a5a4a",
  other: "#0f0f14",
};

export function probeInk(category: ProbeCategory) {
  return ink[category] ?? "#0f0f14";
}

export const probes: Probe[] = [
  {
    id: "alex-r-cbm-r",
    studentId: "alex-r",
    name: "CBM-R · oral reading fluency",
    vendor: "AIMSweb Plus",
    probeId: "AW-OR-3-04",
    category: "academic-reading",
    cadence: "weekly",
    boundGoalLabel: "Goal #2 — reading fluency",
    connected: true,
    latestValue: "62 WCPM",
    latestAt: "2026-05-13T09:14:00",
    trend: [48, 51, 49, 54, 56, 58, 55, 60, 62, 61, 59, 62],
    tone: "good",
    note: "Trend line crossed aim line in week 9.",
  },
  {
    id: "alex-r-maze",
    studentId: "alex-r",
    name: "Maze · reading comprehension",
    vendor: "easyCBM",
    probeId: "EC-MZ-3",
    category: "academic-reading",
    cadence: "biweekly",
    boundGoalLabel: "Goal #3 — comprehension",
    connected: true,
    latestValue: "14 / 25",
    latestAt: "2026-05-09T13:02:00",
    trend: [9, 10, 11, 11, 12, 13, 12, 14, 13, 14],
    tone: "good",
  },
  {
    id: "alex-r-dbr",
    studentId: "alex-r",
    name: "Direct behavior rating · on-task",
    vendor: "DBR-SIS",
    probeId: "DBR-OT-001",
    category: "behavior",
    cadence: "daily",
    boundGoalLabel: "Goal #4 — task engagement",
    connected: true,
    latestValue: "72%",
    latestAt: "2026-05-13T15:20:00",
    trend: [55, 58, 60, 56, 62, 64, 65, 68, 70, 72, 70, 72],
    tone: "good",
  },
  {
    id: "alex-r-cbm-m",
    studentId: "alex-r",
    name: "CBM-M · math computation",
    vendor: "AIMSweb Plus",
    probeId: "AW-MC-3-02",
    category: "academic-math",
    cadence: "weekly",
    boundGoalLabel: "Goal #5 — math facts",
    connected: false,
    latestValue: "—",
    latestAt: "2026-04-28T10:05:00",
    trend: [22, 24, 23, 25, 24],
    tone: "muted",
    note: "Disconnected after curriculum change; re-baseline next Monday.",
  },
  {
    id: "alex-r-service",
    studentId: "alex-r",
    name: "Service minutes · resource room",
    vendor: "In-house roster",
    probeId: "SVC-RR-040",
    category: "service-delivery",
    cadence: "weekly",
    boundGoalLabel: "Service log — 240 min/wk",
    connected: true,
    latestValue: "208 / 240",
    latestAt: "2026-05-12T16:00:00",
    trend: [240, 240, 220, 240, 240, 220, 200, 240, 240, 208],
    tone: "warn",
    note: "32 min owed this week — short Tuesday from snow day.",
  },
];

export type ProbeDataPoint = {
  id: string;
  probeId: string;
  at: string;
  value: string;
  rawScore: number;
  context?: string;
};

export const probeDataPoints: ProbeDataPoint[] = [
  {
    id: "dp-1",
    probeId: "alex-r-cbm-r",
    at: "2026-05-13T09:14:00",
    value: "62 WCPM",
    rawScore: 62,
    context: "passage L3-W14, examiner AR",
  },
  {
    id: "dp-2",
    probeId: "alex-r-dbr",
    at: "2026-05-13T15:20:00",
    value: "72%",
    rawScore: 72,
    context: "rater: JM (gen ed)",
  },
  {
    id: "dp-3",
    probeId: "alex-r-service",
    at: "2026-05-12T16:00:00",
    value: "208 / 240",
    rawScore: 208,
    context: "32 min owed, makeup scheduled Fri",
  },
  {
    id: "dp-4",
    probeId: "alex-r-cbm-r",
    at: "2026-05-06T09:08:00",
    value: "59 WCPM",
    rawScore: 59,
    context: "passage L3-W13",
  },
  {
    id: "dp-5",
    probeId: "alex-r-maze",
    at: "2026-05-09T13:02:00",
    value: "14 / 25",
    rawScore: 14,
  },
  {
    id: "dp-6",
    probeId: "alex-r-dbr",
    at: "2026-05-12T15:20:00",
    value: "70%",
    rawScore: 70,
    context: "rater: JM",
  },
];

export type CollectionLogEntry = {
  id: string;
  at: string;
  actorInitials: string;
  verb: string;
  probeName: string;
  detail?: string;
};

export const collectionLog: CollectionLogEntry[] = [
  {
    id: "log-1",
    at: "2026-05-13T15:20:00",
    actorInitials: "JM",
    verb: "logged",
    probeName: "Direct behavior rating · on-task",
    detail: "72%, period 4",
  },
  {
    id: "log-2",
    at: "2026-05-13T09:14:00",
    actorInitials: "AR",
    verb: "ran",
    probeName: "CBM-R · oral reading fluency",
    detail: "62 WCPM, passage L3-W14",
  },
  {
    id: "log-3",
    at: "2026-05-12T16:00:00",
    actorInitials: "AR",
    verb: "synced",
    probeName: "Service minutes · resource room",
    detail: "208 / 240 — makeup scheduled",
  },
  {
    id: "log-4",
    at: "2026-05-09T13:02:00",
    actorInitials: "AR",
    verb: "ran",
    probeName: "Maze · reading comprehension",
    detail: "14 / 25",
  },
  {
    id: "log-5",
    at: "2026-04-28T10:05:00",
    actorInitials: "AR",
    verb: "disconnected",
    probeName: "CBM-M · math computation",
    detail: "Re-baseline pending curriculum change",
  },
];

export function probesForStudent(studentId: string) {
  return probes.filter((p) => p.studentId === studentId);
}
