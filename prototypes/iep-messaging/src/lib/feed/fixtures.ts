import type {
  ActivityEntry,
  EventRow,
  HomeFeed,
  MessagingRow,
  Persona,
  PinnedThread,
  StudentRef,
  UpcomingItem,
} from "./types";

// Stand-in data for phase A. Phase B replaces this with real queries against
// the per-app Postgres (mirrors sibling apps).

const DIANA: Persona = {
  id: "p_diana",
  displayName: "Diana Patel",
  shortLabel: "CM",
  kind: "case_manager",
};

const STUDENTS: Record<string, StudentRef> = {
  riley: { id: "s_riley", displayName: "Riley Chen", parentNativeLanguage: "en" },
  jordan: { id: "s_jordan", displayName: "Jordan Webb", parentNativeLanguage: "es" },
  maya: { id: "s_maya", displayName: "Maya Liu", parentNativeLanguage: "en" },
  tomas: { id: "s_tomas", displayName: "Tomás Reyes", parentNativeLanguage: "es" },
  aisha: { id: "s_aisha", displayName: "Aisha Singh", parentNativeLanguage: "en" },
};

const UPCOMING: UpcomingItem[] = [
  {
    id: "u_1",
    weekday: "Mon",
    dateLabel: "3/16",
    title: "ARD · annual review",
    student: STUDENTS.jordan,
    schoolDaysOut: 3,
  },
  {
    id: "u_2",
    weekday: "Tue",
    dateLabel: "3/17",
    title: "Eval window closes",
    student: STUDENTS.maya,
    schoolDaysOut: 5,
  },
  {
    id: "u_3",
    weekday: "Thu",
    dateLabel: "3/19",
    title: "Transfer records due",
    student: STUDENTS.aisha,
    schoolDaysOut: 6,
  },
  {
    id: "u_4",
    weekday: "Fri",
    dateLabel: "3/20",
    title: "Manifestation review",
    student: STUDENTS.tomas,
    schoolDaysOut: 1,
  },
];

const ACTION_NEEDED: Array<EventRow | MessagingRow> = [
  // signatures_requested ----------------------------------------------------
  {
    kind: "event",
    eventId: "e_sign_riley",
    bucket: "signatures_requested",
    student: STUDENTS.riley,
    tag: "SIGN",
    verbLabel: "PWN — placement change",
    detail: "Drafted by Sarah K. · awaiting your sign-off",
    audience: "formal_record",
    deadlineAbsolute: "Mar 18",
    deadlineRubric: "5 school days before ARD",
    verb: "Review & sign",
    justification: "Admin signature required by §300.503(b) before PWN can be delivered.",
  },
  {
    kind: "event",
    eventId: "e_sign_tomas",
    bucket: "signatures_requested",
    student: STUDENTS.tomas,
    tag: "SIGN",
    verbLabel: "MDR rationale",
    detail: "IAES day 4 of 45 · cumulative discipline days: 9",
    audience: "formal_record",
    deadlineAbsolute: "Mar 20",
    deadlineRubric: "before MDR meeting",
    verb: "Review & sign",
    justification: "Manifestation determination signature required by §300.530(e).",
  },
  // awaiting_acknowledgement ------------------------------------------------
  {
    kind: "event",
    eventId: "e_ack_riley",
    bucket: "awaiting_acknowledgement",
    student: STUDENTS.riley,
    tag: "PWN",
    verbLabel: "placement change",
    detail: "Delivered Mar 3 · 10 days unacknowledged",
    audience: "family_visible",
    daysOutstanding: 10,
    verb: "Resend",
    justification: "You are Riley's case manager — you steward this outbound notice.",
  },
  {
    kind: "event",
    eventId: "e_ack_aisha",
    bucket: "awaiting_acknowledgement",
    student: STUDENTS.aisha,
    tag: "BRIEF",
    verbLabel: "service-plan update",
    detail: "Yvette M. (gen-ed) not yet acknowledged briefing · §300.323(d)",
    audience: "district_internal",
    daysOutstanding: 8,
    verb: "Nudge",
    justification: "You authored this implementer briefing for Aisha's plan.",
  },
  // mentioned ---------------------------------------------------------------
  {
    kind: "messaging",
    threadId: "t_maya_ot",
    bucket: "mentioned",
    student: STUDENTS.maya,
    subject: "OT progress thread",
    preview: "Sarah K. (OT): \"@Diana — is the new accommodation in effect?\"",
    authorDisplay: "Sarah K.",
    authorRoleShort: "OT",
    audience: "district_internal",
    lastActivityAbsolute: "2h",
    unreadCount: 1,
    verb: "Reply",
    justification: "You're on this thread because you case-manage Maya.",
  },
  // ard_prep ----------------------------------------------------------------
  {
    kind: "messaging",
    threadId: "t_jordan_ard",
    bucket: "ard_prep",
    student: STUDENTS.jordan,
    subject: "annual review",
    preview: "Parent confirmed attendance · agenda not yet shared",
    authorDisplay: "Diana Patel",
    authorRoleShort: "CM",
    audience: "family_visible",
    lastActivityAbsolute: "yesterday",
    unreadCount: 0,
    meetingCountdownSchoolDays: 3,
    translationPending: true,
    verb: "Open thread",
    justification: "Thread is ABOUT Jordan's annual-review meeting on Mon 3/16.",
  },
];

const RECENT_ACTIVITY: ActivityEntry[] = [
  {
    id: "a_1",
    verbLine: "Yvette acknowledged Riley's placement-change PWN",
    ago: "14 min ago",
  },
  {
    id: "a_2",
    verbLine: "Parent of Maya replied in annual-review prep",
    ago: "1h ago",
  },
  {
    id: "a_3",
    verbLine: "Discipline incident logged for Tomás (3 cumul. days)",
    ago: "3h ago",
  },
  {
    id: "a_4",
    verbLine: "Sarah K. closed OT goal-update thread for Aisha",
    ago: "yesterday",
  },
];

const PINNED: PinnedThread[] = [
  {
    id: "p_1",
    subject: "Annual-review prep — Jordan Webb",
    student: STUDENTS.jordan,
    messageCount: 11,
    participantCount: 3,
    audience: "family_visible",
  },
  {
    id: "p_2",
    subject: "Behavior plan revision — Tomás Reyes",
    student: STUDENTS.tomas,
    messageCount: 7,
    participantCount: 4,
    audience: "district_internal",
  },
  {
    id: "p_3",
    subject: "OT progress thread — Maya Liu",
    student: STUDENTS.maya,
    messageCount: 22,
    participantCount: 2,
    audience: "district_internal",
  },
];

export type FeedMode = "default" | "stress" | "empty";

export function getMockHomeFeed(mode: FeedMode = "default"): HomeFeed {
  if (mode === "empty") {
    return {
      persona: DIANA,
      counts: { actionNeeded: 0, subscribed: 12, mentions: 2 },
      upcomingThisWeek: UPCOMING,
      actionNeeded: [],
      recentActivity: RECENT_ACTIVITY,
      pinned: PINNED,
    };
  }

  if (mode === "stress") {
    const longName = STUDENTS.jordan;
    const extras: typeof ACTION_NEEDED = [];
    for (let i = 0; i < 8; i++) {
      extras.push({
        kind: "event",
        eventId: `e_stress_${i}`,
        bucket: "awaiting_acknowledgement",
        student: {
          ...longName,
          displayName: `Maximilian-Theodore Featherstonehaugh-Reyes ${i}`,
        },
        tag: "PWN",
        verbLabel:
          "Lorem ipsum dolor sit amet — placement change with a very long verb label that should truncate gracefully",
        detail:
          "Delivered Mar 3 · 99 days unacknowledged · this detail line is deliberately very long to test wrap and overflow behaviour at the row level",
        audience: "family_visible",
        daysOutstanding: 99,
        verb: "Resend",
        justification:
          "Justification text long enough to test the expand/collapse panel: you are the long-named student's case manager.",
      });
    }
    return {
      persona: DIANA,
      counts: { actionNeeded: ACTION_NEEDED.length + extras.length, subscribed: 99, mentions: 12 },
      upcomingThisWeek: UPCOMING,
      actionNeeded: [...ACTION_NEEDED, ...extras],
      recentActivity: RECENT_ACTIVITY,
      pinned: PINNED,
    };
  }

  return {
    persona: DIANA,
    counts: {
      actionNeeded: ACTION_NEEDED.length,
      subscribed: 12,
      mentions: 2,
    },
    upcomingThisWeek: UPCOMING,
    actionNeeded: ACTION_NEEDED,
    recentActivity: RECENT_ACTIVITY,
    pinned: PINNED,
  };
}
