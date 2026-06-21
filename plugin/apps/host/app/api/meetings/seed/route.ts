/**
 * /api/meetings/seed — dev-only endpoint that populates the meetings
 * store with a realistic five-student caseload.
 *
 * Iter 6 (IEP product loop) expansion: 5 students × ≥1 meeting per
 * lifecycle state (proposed, notice_pending, in_meeting,
 * adjourned_recording, finalized_locked) + seed the four
 * relationship tables (case_managerships, family_memberships,
 * teacher_assignments, student_personas) so the access-control
 * predicates have real edges to project.
 *
 * F1 — scenario dispatch. Default (no query) produces the realistic
 * mixed caseload above. `?scenario=<name>` selects a focused fixture
 * targeting a specific state-chart shape, so journey scripts can
 * walk one meeting in one state without bulk distractions:
 *
 *   - `default` — current behavior (5 + ~25 students; varied states)
 *   - `pwn-draft-awaiting-send` — 1 student, 1 meeting in
 *     `reconciled` state with an auto-drafted PWN sitting in the
 *     draft state. CM sees "Send PWN →" on the chart.
 *   - `signatures-ready-to-adjourn` — 1 student, 1 meeting with
 *     all 3 required-role signatures collected. CM sees "Adjourn →".
 *
 * Persona IDs match the iter-1 expanded directory (cm1 / set1 / get1
 * / rsp1 / fam1 / stu1 / adm1 / eva1 / aud1).
 *
 * Idempotent — every call resets the meetings store first.
 */
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getHost } from "@/boot";
import {
  getMeetingsStore,
  type CreateMeetingOutput,
} from "@plugin/plugin-meetings";
import {
  caseManagerships,
  familyMemberships,
  teacherAssignments,
  studentPersonas,
} from "@plugin/plugin-meetings/tables";
import { calendarApiRef } from "@plugin/plugin-calendar/apiRefs";
import { publishAllMeetings } from "@plugin/plugin-meetings/calendarPush";
import { feedApiRef } from "@plugin/plugin-feed/apiRefs";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import { publishAllMeetingPosts } from "@plugin/plugin-meetings/feedPush";
import { meetingsApiRef } from "@plugin/plugin-meetings/apiRefs";

/**
 * Re-publish every seeded meeting onto the calendar. Called at
 * the END of every seed scenario so a fresh /api/meetings/seed
 * always leaves the calendar in sync (meetings-owned events get
 * wiped + republished). Silent no-op if the calendar plugin
 * isn't installed.
 */
/**
 * When a scenario function publishes calendar events itself
 * (e.g. with custom durations or end times), it sets this flag
 * to true so the dispatcher's post-scenario republish doesn't
 * overwrite the customizations.
 */
let skipNextCalendarRepublish = false;

async function publishMeetingsToCalendarIfPossible(): Promise<void> {
  if (skipNextCalendarRepublish) {
    skipNextCalendarRepublish = false;
    return;
  }
  try {
    const { instance } = await getHost();
    const calendar = instance.apiRegistry.get(calendarApiRef);
    publishAllMeetings({ calendar, store: getMeetingsStore() });
  } catch {
    // Calendar plugin not registered in this deployment — fine.
  }
}

/**
 * M6: after every seed-driven re-shape of the meetings store,
 * the feed plugin's posts need to be re-published so the
 * unified Post store reflects the new meeting set.
 * Mirrors the calendar re-publish above; feed is in
 * optionalConsumes so a missing feed plugin is fine.
 */
async function publishMeetingsToFeedIfPossible(): Promise<void> {
  try {
    const { instance } = await getHost();
    const feed = instance.apiRegistry.get(feedApiRef);
    const directory = instance.apiRegistry.get(directoryApiRef);
    const api = instance.apiRegistry.get(meetingsApiRef);
    const peopleIndex = new Map<string, string>();
    const peopleKindIndex = new Map<string, string>();
    for (const p of directory.list()) {
      peopleIndex.set(p.id, p.displayName);
      peopleKindIndex.set(p.id, p.kind);
    }
    publishAllMeetingPosts({
      feed,
      api: api as unknown as Parameters<typeof publishAllMeetingPosts>[0]["api"],
      store: getMeetingsStore(),
      peopleIndex,
      peopleKindIndex,
    });
  } catch {
    // Feed plugin not registered (or transient init error) — fine.
  }
}

interface SeedStudent {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  /** ISO date (YYYY-MM-DD). Derived from grade so a 3rd-grader is ~8. */
  readonly dateOfBirth: string;
  readonly grade: string;
  readonly homeLanguage: string;
  readonly fieCompletedOn: string;
}

interface SeedRelationship {
  readonly personId: string;
  readonly studentId: string;
}

const STUDENTS: readonly SeedStudent[] = [
  {
    id: "s1",
    firstName: "Annie",
    lastName: "Kowalski",
    dateOfBirth: "2017-09-14",
    grade: "3",
    homeLanguage: "English",
    fieCompletedOn: "2026-04-01",
  },
  {
    id: "s2",
    firstName: "Marco",
    lastName: "Reyes",
    dateOfBirth: "2015-04-22",
    grade: "5",
    homeLanguage: "Spanish",
    fieCompletedOn: "2026-03-15",
  },
  {
    id: "s3",
    firstName: "Marcus",
    lastName: "Thompson",
    dateOfBirth: "2013-11-03",
    grade: "7",
    homeLanguage: "English",
    fieCompletedOn: "2026-02-22",
  },
  {
    id: "s4",
    firstName: "Lila",
    lastName: "Chen",
    dateOfBirth: "2011-06-28",
    grade: "9",
    homeLanguage: "Mandarin",
    fieCompletedOn: "2026-01-10",
  },
  {
    id: "s5",
    firstName: "Devon",
    lastName: "Park",
    dateOfBirth: "2009-02-17",
    grade: "11",
    homeLanguage: "English",
    fieCompletedOn: "2025-12-05",
  },
];

// Iter 2's CASE_MANAGES edges — cm1 case-manages every student in
// this caseload (single case manager for the demo).
const CASE_MANAGERSHIPS: readonly SeedRelationship[] = STUDENTS.map((s) => ({
  personId: "cm1",
  studentId: s.id,
}));

// PARENTS edges — fam1 (Pat Rivera) parents Annie and Marco. The
// other three students need additional family personas; for now the
// switcher only ships fam1, so we link Pat to multiple kids to make
// the demo legible. Future iters can split into per-student family
// personas if needed.
const FAMILY_MEMBERSHIPS: readonly SeedRelationship[] = STUDENTS.map((s) => ({
  personId: "fam1",
  studentId: s.id,
}));

// TEACHES — Sam (sped) teaches all five; Tia (gen-ed) teaches three
// of the five (Annie, Marco, Marcus).
const TEACHER_ASSIGNMENTS: readonly SeedRelationship[] = [
  ...STUDENTS.map((s) => ({ personId: "set1", studentId: s.id })),
  { personId: "get1", studentId: "s1" },
  { personId: "get1", studentId: "s2" },
  { personId: "get1", studentId: "s3" },
];

// IS_STUDENT — Annie's persona stu1 IS the student record s1. The
// other students don't have student personas (younger students don't
// self-advocate in the directory yet).
const STUDENT_PERSONAS: readonly SeedRelationship[] = [
  { personId: "stu1", studentId: "s1" },
];

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (process.env["NODE_ENV"] === "production") {
    return NextResponse.json(
      { ok: false, error: "seed disabled in production" },
      { status: 403 },
    );
  }
  const scenario = req.nextUrl.searchParams.get("scenario") ?? "default";
  const { instance, db } = await getHost();
  const store = getMeetingsStore();
  store.reset();

  // ── Always reset relationship tables; per-scenario builders
  //    decide what to repopulate. Keeps idempotency simple.
  await db.delete(caseManagerships);
  await db.delete(familyMemberships);
  await db.delete(teacherAssignments);
  await db.delete(studentPersonas);

  // Dispatch to a scenario-specific seed. After ANY scenario
  // succeeds, re-publish meetings to the calendar so it reflects
  // the freshly-seeded state.
  const scenarioFns: Record<
    string,
    (
      instance: HostInstance,
      db: HostDb,
      store: MeetingsStoreShape,
    ) => Promise<NextResponse>
  > = {
    "meeting-proposed-no-notice": seedMeetingProposedNoNotice,
    "notice-sent-awaiting-convene": seedNoticeSentAwaitingConvene,
    "pwn-draft-awaiting-send": seedPwnDraftAwaitingSend,
    "signatures-ready-to-adjourn": seedSignaturesReadyToAdjourn,
    "signature-disagree-parent": seedSignatureDisagreeParent,
    "annual-review-approaching": seedAnnualReviewApproaching,
    "recess-pending": seedRecessPending,
    "calendar-mixed-durations": seedCalendarMixedDurations,
  };
  const scenarioFn = scenarioFns[scenario];
  if (scenarioFn !== undefined) {
    const r = await scenarioFn(instance, db, store);
    await publishMeetingsToCalendarIfPossible();
    await publishMeetingsToFeedIfPossible();
    return r;
  }
  if (scenario !== "default") {
    return NextResponse.json(
      {
        ok: false,
        error: `unknown scenario "${scenario}". Known: default, meeting-proposed-no-notice, notice-sent-awaiting-convene, pwn-draft-awaiting-send, signatures-ready-to-adjourn, signature-disagree-parent, annual-review-approaching, recess-pending.`,
      },
      { status: 400 },
    );
  }

  for (const s of STUDENTS) store.upsertStudent(s);

  // ── Seed relationship tables ─────────────────────────────────
  // Reset is done above by the dispatcher.
  await db.insert(caseManagerships).values(
    CASE_MANAGERSHIPS.map((r, i) => ({
      id: `cm-${String(i)}`,
      personId: r.personId,
      studentId: r.studentId,
    })),
  );
  await db.insert(familyMemberships).values(
    FAMILY_MEMBERSHIPS.map((r, i) => ({
      id: `fm-${String(i)}`,
      personId: r.personId,
      studentId: r.studentId,
    })),
  );
  await db.insert(teacherAssignments).values(
    TEACHER_ASSIGNMENTS.map((r, i) => ({
      id: `ta-${String(i)}`,
      personId: r.personId,
      studentId: r.studentId,
    })),
  );
  await db.insert(studentPersonas).values(
    STUDENT_PERSONAS.map((r, i) => ({
      id: `sp-${String(i)}`,
      personId: r.personId,
      studentId: r.studentId,
    })),
  );

  // ── Five meetings, one per lifecycle state ──────────────────
  // Each meeting belongs to a distinct student so the dashboards
  // can show variety. Uses the real iter-1 persona IDs (fam1, adm1,
  // set1, etc.) so attendance resolves to displayNames.
  const now = new Date();
  // Clamp meeting times to school-day hours (9 AM, 11 AM, 1 PM,
  // 3 PM) so the calendar's hour grid (6 AM–8 PM) actually shows
  // them. Without this, the seed inherits the second-of-day from
  // `now` and everything ends up at midnight when the seed runs
  // at midnight.
  const realisticHour = (key: string): number => {
    const hours = [9, 11, 13, 15];
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return hours[h % hours.length] ?? 10;
  };
  const setRealisticTime = (d: Date, key: string): Date => {
    d.setHours(realisticHour(key), 0, 0, 0);
    return d;
  };
  const ymd = (d: Date): string => d.toISOString();
  const daysAgo = (n: number, key: string = `ago-${String(n)}`): string => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return ymd(setRealisticTime(d, key));
  };
  const daysFromNow = (
    n: number,
    key: string = `fwd-${String(n)}`,
  ): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    return ymd(setRealisticTime(d, key));
  };

  const meetingsCreated: string[] = [];

  // ── 1. s5 Devon — "proposed" state (just created, no notice yet)
  {
    const r = await instance.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s5",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
        scheduledAt: daysFromNow(10),
      },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
    if (r.ok) meetingsCreated.push(r.value.meetingId);
  }

  // ── 2. s3 Marcus — "notice_pending" (notice sent, awaiting convene)
  {
    const r = await instance.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s3",
        requiredRoles: [
          "parent",
          "lea_representative",
          "special_ed_teacher",
          "gen_ed_teacher",
        ],
        scheduledAt: daysFromNow(3),
      },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
    if (r.ok) {
      meetingsCreated.push(r.value.meetingId);
      await instance.serverActionRegistry.run(
        "meetings.sendNotice",
        { meetingId: r.value.meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      for (const { personId, requiredRole } of [
        { personId: "fam1", requiredRole: "parent" },
        { personId: "adm1", requiredRole: "lea_representative" },
        { personId: "set1", requiredRole: "special_ed_teacher" },
        { personId: "get1", requiredRole: "gen_ed_teacher" },
      ] as const) {
        await instance.serverActionRegistry.run(
          "meetings.invite",
          { meetingId: r.value.meetingId, personId, requiredRole },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
      }
    }
  }

  // ── 3. s1 Annie — "in_meeting" (convened, in progress)
  {
    const r = await instance.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s1",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
        scheduledAt: ymd(now),
      },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
    if (r.ok) {
      const meetingId = r.value.meetingId;
      meetingsCreated.push(meetingId);
      await instance.serverActionRegistry.run(
        "meetings.sendNotice",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      for (const { personId, requiredRole } of [
        { personId: "fam1", requiredRole: "parent" },
        { personId: "adm1", requiredRole: "lea_representative" },
        { personId: "set1", requiredRole: "special_ed_teacher" },
      ] as const) {
        await instance.serverActionRegistry.run(
          "meetings.invite",
          { meetingId, personId, requiredRole },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
        await instance.serverActionRegistry.run(
          "meetings.recordAttendance",
          { meetingId, personId, requiredRole },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
      }
      await instance.serverActionRegistry.run(
        "meetings.conveneMeeting",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      // Iter 17 seed: present the procedural safeguards notice to
      // the parent so the safeguards page has a "presented" row
      // demonstrating the parent's Acknowledge affordance.
      await instance.serverActionRegistry.run(
        "meetings.presentSafeguards",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      // Iter 16 seed: start two consent records on this in-meeting
      // student so the consent page demonstrates BOTH the parent's
      // grant/deny affordance (pending) AND the revoke affordance
      // (granted). The first goes through to granted; the second
      // stays pending.
      const consentA = await instance.serverActionRegistry.run<
        { consentId: string; status: string }
      >(
        "meetings.startConsent",
        { studentId: "s1", meetingId, type: "initial_evaluation" },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      if (consentA.ok) {
        await instance.serverActionRegistry.run(
          "meetings.grantConsent",
          { consentId: consentA.value.consentId, note: "I agree to the eval." },
          { actor: "fam1", principal: { personId: "fam1", kind: "family" } },
        );
      }
      await instance.serverActionRegistry.run(
        "meetings.startConsent",
        { studentId: "s1", meetingId, type: "initial_services" },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      // Iter 13/14 seed: record decisions in the in_meeting state so
      // the notes page has content + the "Reach consensus" affordance
      // has a non-zero count.
      for (const decision of [
        {
          body: "Increase OT pull-out to 60 min/wk; add fine-motor goal.",
          topic: "proposed action",
        },
        {
          body: "Most recent OT eval (Apr) shows fine-motor at the 12th percentile.",
          topic: "explanation",
        },
        {
          body: "Considered push-in only; team agreed pull-out gives focused practice.",
          topic: "other options",
        },
      ] as const) {
        await instance.serverActionRegistry.run(
          "meetings.recordDecision",
          { meetingId, ...decision },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
      }
    }
  }

  // ── 4. s2 Marco — "adjourned_recording" (consensus reached, awaiting signatures)
  {
    const r = await instance.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s2",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
        scheduledAt: daysAgo(2),
      },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
    if (r.ok) {
      const meetingId = r.value.meetingId;
      meetingsCreated.push(meetingId);
      await instance.serverActionRegistry.run(
        "meetings.sendNotice",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      for (const { personId, requiredRole } of [
        { personId: "fam1", requiredRole: "parent" },
        { personId: "adm1", requiredRole: "lea_representative" },
        { personId: "set1", requiredRole: "special_ed_teacher" },
      ] as const) {
        await instance.serverActionRegistry.run(
          "meetings.invite",
          { meetingId, personId, requiredRole },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
        await instance.serverActionRegistry.run(
          "meetings.recordAttendance",
          { meetingId, personId, requiredRole },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
      }
      await instance.serverActionRegistry.run(
        "meetings.conveneMeeting",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      // Iter 14 seed: record decisions before consensus so the
      // auto-drafted PWN has non-empty field values for the
      // snapshot + parent-review snapshot.
      for (const decision of [
        {
          body: "Move Marco from co-taught math to a small-group resource setting.",
          topic: "proposed action",
        },
        {
          body: "Universal screener trended down two cycles; co-taught model not closing the gap.",
          topic: "explanation",
        },
        {
          body: "Considered: 1:1 paraprofessional support. Team felt small-group instruction better targets the skill gap.",
          topic: "other options",
        },
      ] as const) {
        await instance.serverActionRegistry.run(
          "meetings.recordDecision",
          { meetingId, ...decision },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
      }
      await instance.serverActionRegistry.run(
        "meetings.reachConsensus",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      // Iter 14/15 seed: send the auto-drafted PWN so the parent
      // persona snapshot shows the "Acknowledge" affordance. The
      // bridge actor's draftPwn call returns synchronously into the
      // pwns table, so we can look it up by meeting id here without
      // racing.
      await new Promise((r) => setTimeout(r, 10));
      const autoDrafted = store.listPwns(meetingId);
      if (autoDrafted[0] !== undefined) {
        await instance.serverActionRegistry.run(
          "meetings.sendPwn",
          { pwnId: autoDrafted[0].id },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
      }
      // Iter 18 seed: record one signature (parent) on Marco's
      // adjourned_recording meeting so the snapshot shows the
      // "partial ceremony" state — parent signed, LEA + sped
      // teacher still awaiting.
      await instance.serverActionRegistry.run(
        "meetings.recordSignature",
        {
          meetingId,
          personId: "fam1",
          agreement: "agree",
        },
        { actor: "fam1", principal: { personId: "fam1", kind: "family" } },
      );
    }
  }

  // ── 5. s4 Lila — "finalized_locked" (fully done — for trend data)
  // For now, just create + advance to the final state via the same
  // sequence as Marco; signature recording isn't strict here because
  // we just want the lifecycle state for visualization.
  {
    const r = await instance.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: "s4",
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
        scheduledAt: daysAgo(14),
      },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
    if (r.ok) {
      const meetingId = r.value.meetingId;
      meetingsCreated.push(meetingId);
      await instance.serverActionRegistry.run(
        "meetings.sendNotice",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      for (const { personId, requiredRole } of [
        { personId: "fam1", requiredRole: "parent" },
        { personId: "adm1", requiredRole: "lea_representative" },
        { personId: "set1", requiredRole: "special_ed_teacher" },
      ] as const) {
        await instance.serverActionRegistry.run(
          "meetings.invite",
          { meetingId, personId, requiredRole },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
        await instance.serverActionRegistry.run(
          "meetings.recordAttendance",
          { meetingId, personId, requiredRole },
          { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
        );
      }
      await instance.serverActionRegistry.run(
        "meetings.conveneMeeting",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      await instance.serverActionRegistry.run(
        "meetings.reachConsensus",
        { meetingId },
        { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
      );
      // Patch finalizedAt directly on the store so the timeline
      // shows a "complete" Finalize gate. The signature ceremony +
      // adjournMeeting actions land in iters 18-19.
      store.updateMeeting(meetingId, {
        finalizedAt: daysAgo(12),
        state: "finalized_locked",
      });
    }
  }

  // ── Iter 25: district-realistic bulk ──────────────────────────
  // The 5 hand-crafted meetings above tell a curated demo story.
  // The bulk generator below adds ~25 students + 50 meetings spread
  // across the lifecycle so the compliance dashboard, caseload
  // distribution, and persona-scoped rosters all read as a real
  // school, not a unit test. Deterministic — same seed every reload.

  const FIRST_NAMES = [
    "Amelia", "Liam", "Aisha", "Diego", "Sophia", "Noah", "Priya", "Mateo",
    "Zara", "Ethan", "Yuki", "Caleb", "Imani", "Owen", "Layla", "Hudson",
    "Mira", "Sebastian", "Anya", "Theodore", "Esha", "Felix", "Maya", "Jasper",
    "Lila", "Rowan", "Naomi", "Silas", "Penelope", "Mateo",
  ];
  const LAST_NAMES = [
    "Kim", "Patel", "Rivera", "Johnson", "Nguyen", "Bennett", "Hassan",
    "Wei", "Delgado", "Goldstein", "Okafor", "Yamamoto", "Castellanos",
    "Anderson", "Williams", "Garcia", "Lopez", "Martinez", "Hernandez",
    "Thompson", "Park", "Singh", "Chen", "Tanaka", "Sandoval",
    "Wright", "Liu", "Davies", "Brooks", "Patel",
  ];
  const HOME_LANGUAGES = [
    "English", "Spanish", "Mandarin", "Vietnamese", "Arabic", "Russian",
    "Tagalog", "Korean", "Haitian Creole",
  ];
  // Distribution-shaping: most students English, then Spanish, then a
  // tail of other languages — matches WA OSPI's actual distribution.
  const LANG_WEIGHT = [
    0, 0, 0, 0, 0, 0, // English × 6
    1, 1, 1, // Spanish × 3
    2, 3, 4, 5, 6, 7, 8, // long tail × 1 each
  ];

  // Helpers for deterministic generation. A simple FNV-1a-ish hash
  // keeps "random" picks stable across reloads.
  const hash = (s: string): number => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  };
  const pick = <T,>(arr: readonly T[], key: string): T => {
    const v = arr[hash(key) % arr.length];
    if (v === undefined) throw new Error("pick: empty array");
    return v;
  };

  const CMS = ["cm1", "cm2", "cm3", "cm4"] as const;
  const SET_TEACHERS = ["set1", "set2", "set3", "set4"] as const;
  const GET_TEACHERS = ["get1", "get2", "get3", "get4"] as const;
  const RSPS = ["rsp1", "rsp2", "rsp3"] as const;
  const FAMILIES = [
    "fam1", "fam2", "fam3", "fam4", "fam5",
    "fam6", "fam7", "fam8", "fam9", "fam10",
  ] as const;

  type BulkStudent = SeedStudent & {
    readonly cm: string;
    readonly family: string;
    readonly sped: string;
    readonly genEd: string | null;
    readonly rsp: string | null;
  };

  const BULK_COUNT = 25;
  const bulkStudents: BulkStudent[] = [];
  for (let i = 0; i < BULK_COUNT; i++) {
    const id = `s${String(10 + i)}`; // s10..s34
    const firstName = pick(FIRST_NAMES, `${id}-first`);
    const lastName = pick(LAST_NAMES, `${id}-last`);
    const grade = String((hash(id) % 12) + 1);
    const homeLanguage =
      HOME_LANGUAGES[pick(LANG_WEIGHT, `${id}-lang`)] ?? "English";
    // FIE completed somewhere in the last 18 months — varied so the
    // /students roster has a realistic spread of dates.
    const fieDaysAgo = (hash(`${id}-fie`) % 540) + 30;
    const fieDate = new Date(now);
    fieDate.setDate(fieDate.getDate() - fieDaysAgo);
    const fieCompletedOn = fieDate.toISOString().slice(0, 10);

    // Date-of-birth keyed to the grade so the roster reads as a
    // school: a 3rd-grader is ~8, an 11th-grader is ~16. Day-in-year
    // jittered per id so two same-grade students don't share a DOB.
    const ageYears = Number(grade) + 5;
    const dobYear = now.getFullYear() - ageYears;
    const dobDay = ((hash(`${id}-dob`) % 365) + 1).toString().padStart(3, "0");
    const dobDate = new Date(`${String(dobYear)}-01-01T00:00:00Z`);
    dobDate.setUTCDate(Number(dobDay));
    const dateOfBirth = dobDate.toISOString().slice(0, 10);

    // Has a gen-ed teacher (most do — mainstreaming the default);
    // has an RSP iff the student needs related services (about 60%).
    const hasGenEd = hash(`${id}-genEd`) % 5 !== 0;
    const hasRsp = hash(`${id}-rsp`) % 5 < 3;

    bulkStudents.push({
      id,
      firstName,
      lastName,
      dateOfBirth,
      grade,
      homeLanguage,
      fieCompletedOn,
      cm: pick(CMS, `${id}-cm`),
      family: pick(FAMILIES, `${id}-family`),
      sped: pick(SET_TEACHERS, `${id}-sped`),
      genEd: hasGenEd ? pick(GET_TEACHERS, `${id}-genEd`) : null,
      rsp: hasRsp ? pick(RSPS, `${id}-rsp`) : null,
    });
  }

  // Persist students + edges.
  for (const s of bulkStudents) store.upsertStudent(s);
  await db.insert(caseManagerships).values(
    bulkStudents.map((s, i) => ({
      id: `cm-bulk-${String(i)}`,
      personId: s.cm,
      studentId: s.id,
    })),
  );
  await db.insert(familyMemberships).values(
    bulkStudents.map((s, i) => ({
      id: `fm-bulk-${String(i)}`,
      personId: s.family,
      studentId: s.id,
    })),
  );
  await db.insert(teacherAssignments).values(
    bulkStudents.flatMap((s, i) => {
      const rows: { id: string; personId: string; studentId: string }[] = [
        { id: `ta-bulk-sped-${String(i)}`, personId: s.sped, studentId: s.id },
      ];
      if (s.genEd !== null) {
        rows.push({
          id: `ta-bulk-gen-${String(i)}`,
          personId: s.genEd,
          studentId: s.id,
        });
      }
      if (s.rsp !== null) {
        rows.push({
          id: `ta-bulk-rsp-${String(i)}`,
          personId: s.rsp,
          studentId: s.id,
        });
      }
      return rows;
    }),
  );

  // Generate meetings per student at varied lifecycle states.
  // Distribution: 25% proposed, 25% notice_pending, 15% in_meeting,
  // 15% reconciled, 10% adjourned_recording, 10% finalized_locked.
  type BulkMeetingState =
    | "proposed"
    | "notice_pending"
    | "in_meeting"
    | "reconciled"
    | "adjourned_recording"
    | "finalized_locked";
  const STATE_WEIGHTS: ReadonlyArray<[BulkMeetingState, number]> = [
    ["proposed", 25],
    ["notice_pending", 25],
    ["in_meeting", 15],
    ["reconciled", 15],
    ["adjourned_recording", 10],
    ["finalized_locked", 10],
  ];
  const pickState = (key: string): BulkMeetingState => {
    const roll = hash(key) % 100;
    let acc = 0;
    for (const [state, weight] of STATE_WEIGHTS) {
      acc += weight;
      if (roll < acc) return state;
    }
    return "proposed";
  };

  for (const s of bulkStudents) {
    const state = pickState(`${s.id}-state`);
    // Iter 25: inject realistic gate slippage so the compliance
    // dashboard tells a real story.
    //   - 20% of proposed meetings have a PAST scheduledAt → counts
    //     as "notice overdue" (the CM forgot to send the 5-day notice
    //     before the meeting date).
    //   - 25% of notice_pending meetings have a past scheduledAt →
    //     counts as "convene overdue" (notice went out but the
    //     meeting never happened).
    const slipNotice = state === "proposed" && hash(`${s.id}-slip`) % 5 === 0;
    const slipConvene =
      state === "notice_pending" && hash(`${s.id}-slip`) % 4 === 0;
    // Schedule offset varies by state — proposed leans future, finalized leans past.
    const offsetDays = slipNotice
      ? -((hash(`${s.id}-off`) % 5) + 2) // 2-7 days ago
      : slipConvene
        ? -((hash(`${s.id}-off`) % 3) + 1) // 1-3 days ago
        : state === "proposed"
          ? (hash(`${s.id}-off`) % 14) + 3 // 3-17 days out
          : state === "notice_pending"
            ? (hash(`${s.id}-off`) % 7) + 1 // 1-7 days out
            : state === "in_meeting"
              ? (hash(`${s.id}-off`) % 3) - 2 // -2..0 (just happened)
              : state === "reconciled" || state === "adjourned_recording"
                ? -((hash(`${s.id}-off`) % 14) + 1) // 1-14 days ago
                : -((hash(`${s.id}-off`) % 60) + 14); // 14-74 days ago

    const scheduledAt =
      offsetDays >= 0 ? daysFromNow(offsetDays) : daysAgo(-offsetDays);
    const cmPrincipal = { personId: s.cm, kind: "case_manager" } as const;
    const requiredRoles: ("parent" | "lea_representative" | "special_ed_teacher" | "gen_ed_teacher")[] =
      ["parent", "lea_representative", "special_ed_teacher"];
    if (s.genEd !== null) requiredRoles.push("gen_ed_teacher");

    const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      { studentId: s.id, requiredRoles, scheduledAt },
      { actor: s.cm, principal: cmPrincipal },
    );
    if (!created.ok) continue;
    const meetingId = created.value.meetingId;
    meetingsCreated.push(meetingId);

    // Drive the meeting forward based on its target state.
    if (state === "proposed") continue;

    await instance.serverActionRegistry.run(
      "meetings.sendNotice",
      { meetingId },
      { actor: s.cm, principal: cmPrincipal },
    );
    // Invite participants.
    const invites: Array<{
      personId: string;
      requiredRole: "parent" | "lea_representative" | "special_ed_teacher" | "gen_ed_teacher";
    }> = [
      { personId: s.family, requiredRole: "parent" },
      { personId: "adm1", requiredRole: "lea_representative" },
      { personId: s.sped, requiredRole: "special_ed_teacher" },
    ];
    if (s.genEd !== null) {
      invites.push({ personId: s.genEd, requiredRole: "gen_ed_teacher" });
    }
    for (const inv of invites) {
      await instance.serverActionRegistry.run(
        "meetings.invite",
        { meetingId, ...inv },
        { actor: s.cm, principal: cmPrincipal },
      );
    }
    if (state === "notice_pending") continue;

    // Record attendance + convene.
    for (const inv of invites) {
      await instance.serverActionRegistry.run(
        "meetings.recordAttendance",
        { meetingId, personId: inv.personId, requiredRole: inv.requiredRole },
        { actor: s.cm, principal: cmPrincipal },
      );
    }
    await instance.serverActionRegistry.run(
      "meetings.conveneMeeting",
      { meetingId },
      { actor: s.cm, principal: cmPrincipal },
    );
    if (state === "in_meeting") {
      // Add 1-2 decisions so notes feed has activity.
      const decisionCount = (hash(`${s.id}-dec`) % 2) + 1;
      for (let d = 0; d < decisionCount; d++) {
        await instance.serverActionRegistry.run(
          "meetings.recordDecision",
          {
            meetingId,
            body: pick(
              [
                "Team reviewed progress on current goals.",
                "Considered adding 30 min/wk of small-group instruction.",
                "Reviewed recent universal-screener data.",
                "Discussed accommodations for upcoming state assessment.",
                "Considered increase in OT minutes.",
              ],
              `${s.id}-dec-${String(d)}-body`,
            ),
            topic: pick(
              ["proposed action", "explanation", "other options", "team note"],
              `${s.id}-dec-${String(d)}-topic`,
            ),
          },
          { actor: s.cm, principal: cmPrincipal },
        );
      }
      continue;
    }

    // Drive to consensus (auto-drafts PWN).
    // Add 2-3 decisions before consensus so the PWN has content.
    for (let d = 0; d < 3; d++) {
      const topic = ["proposed action", "explanation", "other options"][d] ?? "team note";
      await instance.serverActionRegistry.run(
        "meetings.recordDecision",
        {
          meetingId,
          body: pick(
            [
              "Increased pull-out support by 30 min/week.",
              "Added co-taught math placement for next semester.",
              "Reviewed and revised behavioral goals.",
              "Adjusted assessment accommodations per state guidance.",
              "Updated reading goal targets based on progress data.",
            ],
            `${s.id}-bulk-dec-${String(d)}`,
          ),
          topic,
        },
        { actor: s.cm, principal: cmPrincipal },
      );
    }
    await instance.serverActionRegistry.run(
      "meetings.reachConsensus",
      { meetingId },
      { actor: s.cm, principal: cmPrincipal },
    );
    if (state === "reconciled") continue;

    // Send the auto-drafted PWN.
    await new Promise((r) => setTimeout(r, 5));
    const pwnRows = store.listPwns(meetingId);
    if (pwnRows[0] !== undefined) {
      await instance.serverActionRegistry.run(
        "meetings.sendPwn",
        { pwnId: pwnRows[0].id },
        { actor: s.cm, principal: cmPrincipal },
      );
    }
    if (state === "adjourned_recording") {
      // adjournMeeting is ORGANIZES-gated and these meetings have
      // no organizer set; patch the state directly so the compliance
      // dashboard sees them in adjourned_recording (counts as
      // "finalize pending" — signature ceremony stalled).
      store.updateMeeting(meetingId, { state: "adjourned_recording" });
      continue;
    }

    // For finalized_locked, patch the row.
    store.updateMeeting(meetingId, {
      finalizedAt: daysAgo((hash(`${s.id}-fin`) % 45) + 5),
      state: "finalized_locked",
    });
  }

  // Re-publish every seeded meeting onto the calendar.
  await publishMeetingsToCalendarIfPossible();

  return NextResponse.json({
    ok: true,
    studentCount: store.listStudentIds().length,
    meetingCount: store.listMeetingIds().length,
    meetingIds: meetingsCreated,
    relationships: {
      caseManagerships: CASE_MANAGERSHIPS.length + bulkStudents.length,
      familyMemberships: FAMILY_MEMBERSHIPS.length + bulkStudents.length,
      teacherAssignments:
        TEACHER_ASSIGNMENTS.length +
        bulkStudents.reduce(
          (n, s) => n + 1 + (s.genEd !== null ? 1 : 0) + (s.rsp !== null ? 1 : 0),
          0,
        ),
      studentPersonas: STUDENT_PERSONAS.length,
    },
  });
}

// ─────────────────────────────────────────────────────────────────
// Focused scenario builders.
//
// Each one resets the store + relationship tables (already done by
// the dispatcher) and produces a SINGLE student + SINGLE meeting in
// a specific state-chart shape, so a journey script can walk the
// chart for that exact shape without the noise of the default
// 30-student mix.
// ─────────────────────────────────────────────────────────────────

type HostInstance = Awaited<ReturnType<typeof getHost>>["instance"];
type HostDb = Awaited<ReturnType<typeof getHost>>["db"];
type MeetingsStoreShape = ReturnType<typeof getMeetingsStore>;

const SCENARIO_STUDENT: SeedStudent = {
  id: "s1",
  firstName: "Annie",
  lastName: "Kowalski",
  dateOfBirth: "2017-09-14",
  grade: "3",
  homeLanguage: "English",
  fieCompletedOn: "2026-04-01",
};

async function seedRelationshipsForScenario(db: HostDb): Promise<void> {
  await db.insert(caseManagerships).values([
    { id: "cm-0", personId: "cm1", studentId: SCENARIO_STUDENT.id },
  ]);
  await db.insert(familyMemberships).values([
    { id: "fm-0", personId: "fam1", studentId: SCENARIO_STUDENT.id },
  ]);
  await db.insert(teacherAssignments).values([
    { id: "ta-0", personId: "set1", studentId: SCENARIO_STUDENT.id },
    { id: "ta-1", personId: "get1", studentId: SCENARIO_STUDENT.id },
  ]);
  await db.insert(studentPersonas).values([
    { id: "sp-0", personId: "stu1", studentId: SCENARIO_STUDENT.id },
  ]);
}

const CM_PRINCIPAL = {
  actor: "cm1" as const,
  principal: { personId: "cm1", kind: "case_manager" as const },
};

async function seedPwnDraftAwaitingSend(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  store.upsertStudent(SCENARIO_STUDENT);
  await seedRelationshipsForScenario(db);

  const now = new Date();
  const daysAgo = (n: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return d.toISOString();
  };

  // Create meeting → notice → invite → attendance → convene →
  // decisions → reachConsensus (which auto-drafts the PWN). STOP
  // before sendPwn. Result: PWN in `draft` state. cm sees the
  // "Awaiting send" row with "Send PWN →" CTA on the chart.
  const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    {
      studentId: SCENARIO_STUDENT.id,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      scheduledAt: daysAgo(1),
    },
    CM_PRINCIPAL,
  );
  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: "createMeeting failed", details: created },
      { status: 500 },
    );
  }
  const meetingId = created.value.meetingId;
  await instance.serverActionRegistry.run(
    "meetings.sendNotice",
    { meetingId },
    CM_PRINCIPAL,
  );
  for (const { personId, requiredRole } of [
    { personId: "fam1", requiredRole: "parent" as const },
    { personId: "adm1", requiredRole: "lea_representative" as const },
    { personId: "set1", requiredRole: "special_ed_teacher" as const },
  ]) {
    await instance.serverActionRegistry.run(
      "meetings.invite",
      { meetingId, personId, requiredRole },
      CM_PRINCIPAL,
    );
    await instance.serverActionRegistry.run(
      "meetings.recordAttendance",
      { meetingId, personId, requiredRole },
      CM_PRINCIPAL,
    );
  }
  await instance.serverActionRegistry.run(
    "meetings.conveneMeeting",
    { meetingId },
    CM_PRINCIPAL,
  );
  for (const decision of [
    {
      body: "Add 30 min/wk pull-out OT; new fine-motor goal.",
      topic: "proposed action",
    },
    {
      body: "April OT eval shows fine-motor at 12th percentile.",
      topic: "explanation",
    },
    {
      body: "Considered push-in only; pull-out gives focused practice.",
      topic: "other options",
    },
  ] as const) {
    await instance.serverActionRegistry.run(
      "meetings.recordDecision",
      { meetingId, ...decision },
      CM_PRINCIPAL,
    );
  }
  await instance.serverActionRegistry.run(
    "meetings.reachConsensus",
    { meetingId },
    CM_PRINCIPAL,
  );
  // NOTE: deliberately do NOT call sendPwn — the auto-drafted PWN
  // stays in `draft` so the chart shows "Awaiting send" + cm CTA.
  return NextResponse.json({
    ok: true,
    scenario: "pwn-draft-awaiting-send",
    studentId: SCENARIO_STUDENT.id,
    meetingId,
  });
}

async function seedSignaturesReadyToAdjourn(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  store.upsertStudent(SCENARIO_STUDENT);
  await seedRelationshipsForScenario(db);

  const now = new Date();
  const daysAgo = (n: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return d.toISOString();
  };

  const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    {
      studentId: SCENARIO_STUDENT.id,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      scheduledAt: daysAgo(2),
    },
    CM_PRINCIPAL,
  );
  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: "createMeeting failed", details: created },
      { status: 500 },
    );
  }
  const meetingId = created.value.meetingId;
  await instance.serverActionRegistry.run(
    "meetings.sendNotice",
    { meetingId },
    CM_PRINCIPAL,
  );
  const invitees = [
    { personId: "fam1", requiredRole: "parent" as const },
    { personId: "adm1", requiredRole: "lea_representative" as const },
    { personId: "set1", requiredRole: "special_ed_teacher" as const },
  ];
  for (const inv of invitees) {
    await instance.serverActionRegistry.run(
      "meetings.invite",
      { meetingId, personId: inv.personId, requiredRole: inv.requiredRole },
      CM_PRINCIPAL,
    );
    await instance.serverActionRegistry.run(
      "meetings.recordAttendance",
      { meetingId, personId: inv.personId, requiredRole: inv.requiredRole },
      CM_PRINCIPAL,
    );
  }
  await instance.serverActionRegistry.run(
    "meetings.conveneMeeting",
    { meetingId },
    CM_PRINCIPAL,
  );
  for (const decision of [
    { body: "Adopt the revised goals package as drafted.", topic: "proposed action" },
    { body: "Q3 progress data supports moving to consultative model.", topic: "explanation" },
    { body: "Considered status quo; team felt revised goals better targeted gaps.", topic: "other options" },
  ] as const) {
    await instance.serverActionRegistry.run(
      "meetings.recordDecision",
      { meetingId, ...decision },
      CM_PRINCIPAL,
    );
  }
  await instance.serverActionRegistry.run(
    "meetings.reachConsensus",
    { meetingId },
    CM_PRINCIPAL,
  );
  // Collect all 3 signatures so cm sees "Adjourn →".
  // Policy: meetings.recordSignature passes when the actor has any
  // of {CASE_MANAGES, PARENTS, TEACHES, ORGANIZES} on the student;
  // cm1 has CASE_MANAGES so it can stamp every required-role row.
  // (Admin without ORGANIZES on this meeting would fail the gate.)
  for (const inv of invitees) {
    await instance.serverActionRegistry.run(
      "meetings.recordSignature",
      { meetingId, personId: inv.personId, agreement: "agree" },
      CM_PRINCIPAL,
    );
  }
  return NextResponse.json({
    ok: true,
    scenario: "signatures-ready-to-adjourn",
    studentId: SCENARIO_STUDENT.id,
    meetingId,
  });
}

async function seedMeetingProposedNoNotice(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  store.upsertStudent(SCENARIO_STUDENT);
  await seedRelationshipsForScenario(db);

  const now = new Date();
  const daysFromNow = (n: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    return d.toISOString();
  };

  // Just createMeeting — no sendNotice, no invite, nothing else.
  // The chart should show "Send notice (§300.322)" as the active
  // row with cm CTA "Send notice →".
  const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    {
      studentId: SCENARIO_STUDENT.id,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      scheduledAt: daysFromNow(10),
    },
    CM_PRINCIPAL,
  );
  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: "createMeeting failed", details: created },
      { status: 500 },
    );
  }
  return NextResponse.json({
    ok: true,
    scenario: "meeting-proposed-no-notice",
    studentId: SCENARIO_STUDENT.id,
    meetingId: created.value.meetingId,
  });
}

async function seedNoticeSentAwaitingConvene(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  store.upsertStudent(SCENARIO_STUDENT);
  await seedRelationshipsForScenario(db);

  const now = new Date();
  const daysFromNow = (n: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() + n);
    return d.toISOString();
  };

  // createMeeting → sendNotice → invite all required roles. STOP
  // before recordAttendance / conveneMeeting. State is now
  // `notice_pending`. Chart should show:
  //   ✓ Meeting proposed
  //   ✓ Notice sent
  //   ◐ Awaiting convene → cm sees "Convene →"
  const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    {
      studentId: SCENARIO_STUDENT.id,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      scheduledAt: daysFromNow(5),
    },
    CM_PRINCIPAL,
  );
  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: "createMeeting failed", details: created },
      { status: 500 },
    );
  }
  const meetingId = created.value.meetingId;
  await instance.serverActionRegistry.run(
    "meetings.sendNotice",
    { meetingId },
    CM_PRINCIPAL,
  );
  for (const { personId, requiredRole } of [
    { personId: "fam1", requiredRole: "parent" as const },
    { personId: "adm1", requiredRole: "lea_representative" as const },
    { personId: "set1", requiredRole: "special_ed_teacher" as const },
  ]) {
    await instance.serverActionRegistry.run(
      "meetings.invite",
      { meetingId, personId, requiredRole },
      CM_PRINCIPAL,
    );
  }
  return NextResponse.json({
    ok: true,
    scenario: "notice-sent-awaiting-convene",
    studentId: SCENARIO_STUDENT.id,
    meetingId,
  });
}

async function seedSignatureDisagreeParent(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  store.upsertStudent(SCENARIO_STUDENT);
  await seedRelationshipsForScenario(db);

  const now = new Date();
  const daysAgo = (n: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return d.toISOString();
  };

  // Standard convene → consensus path, but parent signs with
  // `disagree`. The chart should flip the parent's row from "Signed"
  // (green done) to "Signed — Disagree" (red denied) + name a
  // due-process detail line.
  const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    {
      studentId: SCENARIO_STUDENT.id,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      scheduledAt: daysAgo(2),
    },
    CM_PRINCIPAL,
  );
  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: "createMeeting failed", details: created },
      { status: 500 },
    );
  }
  const meetingId = created.value.meetingId;
  await instance.serverActionRegistry.run(
    "meetings.sendNotice",
    { meetingId },
    CM_PRINCIPAL,
  );
  const invitees = [
    { personId: "fam1", requiredRole: "parent" as const, posture: "disagree" as const },
    { personId: "adm1", requiredRole: "lea_representative" as const, posture: "agree" as const },
    { personId: "set1", requiredRole: "special_ed_teacher" as const, posture: "agree" as const },
  ];
  for (const inv of invitees) {
    await instance.serverActionRegistry.run(
      "meetings.invite",
      { meetingId, personId: inv.personId, requiredRole: inv.requiredRole },
      CM_PRINCIPAL,
    );
    await instance.serverActionRegistry.run(
      "meetings.recordAttendance",
      { meetingId, personId: inv.personId, requiredRole: inv.requiredRole },
      CM_PRINCIPAL,
    );
  }
  await instance.serverActionRegistry.run(
    "meetings.conveneMeeting",
    { meetingId },
    CM_PRINCIPAL,
  );
  for (const decision of [
    {
      body: "Move student to a more restrictive setting (resource).",
      topic: "proposed action",
    },
    {
      body: "Reading screener shows persistent gap over two cycles.",
      topic: "explanation",
    },
    {
      body: "Considered keeping push-in only; team felt resource better.",
      topic: "other options",
    },
  ] as const) {
    await instance.serverActionRegistry.run(
      "meetings.recordDecision",
      { meetingId, ...decision },
      CM_PRINCIPAL,
    );
  }
  await instance.serverActionRegistry.run(
    "meetings.reachConsensus",
    { meetingId },
    CM_PRINCIPAL,
  );
  for (const inv of invitees) {
    await instance.serverActionRegistry.run(
      "meetings.recordSignature",
      { meetingId, personId: inv.personId, agreement: inv.posture },
      CM_PRINCIPAL,
    );
  }
  return NextResponse.json({
    ok: true,
    scenario: "signature-disagree-parent",
    studentId: SCENARIO_STUDENT.id,
    meetingId,
  });
}

async function seedAnnualReviewApproaching(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  store.upsertStudent(SCENARIO_STUDENT);
  await seedRelationshipsForScenario(db);

  // Create a meeting whose finalizedAt is ~340 days ago — annual
  // review due in ~25 days, well inside the 60-day "approaching"
  // window. CM should see "Annual review approaching" as an active
  // row with "Schedule next meeting →" CTA on the chart.
  const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    {
      studentId: SCENARIO_STUDENT.id,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      scheduledAt: new Date(Date.now() - 360 * 24 * 60 * 60 * 1000).toISOString(),
    },
    CM_PRINCIPAL,
  );
  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: "createMeeting failed", details: created },
      { status: 500 },
    );
  }
  const meetingId = created.value.meetingId;
  // Fast-forward straight to finalized_locked with the full
  // lifecycle history back-dated. Skips the state-machine
  // ceremony — this fixture exists to exercise the
  // post-finalization chart rows, so the chart should show
  // every prior step as already DONE (notice sent, meeting
  // convened, finalized 340 days ago — annual review now
  // 25 days out).
  const noticeSentAt = new Date(
    Date.now() - 355 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const heldAt = new Date(
    Date.now() - 350 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const finalizedAt = new Date(
    Date.now() - 340 * 24 * 60 * 60 * 1000,
  ).toISOString();
  store.updateMeeting(meetingId, {
    noticeSentAt,
    heldAt,
    finalizedAt,
    state: "finalized_locked",
  });
  return NextResponse.json({
    ok: true,
    scenario: "annual-review-approaching",
    studentId: SCENARIO_STUDENT.id,
    meetingId,
    finalizedAt,
  });
}

async function seedRecessPending(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  store.upsertStudent(SCENARIO_STUDENT);
  await seedRelationshipsForScenario(db);

  const now = new Date();
  const daysAgo = (n: number): string => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return d.toISOString();
  };

  // Create + convene a meeting, then patch directly to
  // `recess_pending`. The state machine has a `requestRecess`
  // path but it's gated by team-disagreement signals we don't
  // model in seed; for fixture purposes patching the row gets us
  // the chart shape we want to verify.
  const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
    "meetings.createMeeting",
    {
      studentId: SCENARIO_STUDENT.id,
      requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      scheduledAt: daysAgo(3),
    },
    CM_PRINCIPAL,
  );
  if (!created.ok) {
    return NextResponse.json(
      { ok: false, error: "createMeeting failed", details: created },
      { status: 500 },
    );
  }
  const meetingId = created.value.meetingId;
  await instance.serverActionRegistry.run(
    "meetings.sendNotice",
    { meetingId },
    CM_PRINCIPAL,
  );
  // 5 days remaining in the recess window — well inside the
  // active band, not yet lapsed. Patch the row directly.
  const recessStartedAt = daysAgo(1);
  const recessEndsAt = new Date(
    Date.now() + 5 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const heldAt = daysAgo(2);
  store.updateMeeting(meetingId, {
    heldAt,
    recessStartedAt,
    recessEndsAt,
    state: "recess_pending",
  });
  return NextResponse.json({
    ok: true,
    scenario: "recess-pending",
    studentId: SCENARIO_STUDENT.id,
    meetingId,
    recessEndsAt,
  });
}

/**
 * calendar-mixed-durations — six meetings on the same day, with
 * a deliberate spread of durations (15min, 30min, 45min, 1hr,
 * 90min, 2hr) AND an overlapping pair so the calendar week-view
 * layout shows both adaptive event-block rendering AND
 * side-by-side lane assignment.
 *
 * The meetings store records scheduledAt; we patch the calendar
 * directly with custom end times since the meeting domain doesn't
 * model end-time today.
 */
async function seedCalendarMixedDurations(
  instance: HostInstance,
  db: HostDb,
  store: MeetingsStoreShape,
): Promise<NextResponse> {
  // Six students get one meeting each, all scheduled today at
  // different times so the calendar surfaces them spread across
  // the day. We bypass the state-machine ceremony — the goal is
  // a curated calendar visualization, not a domain flow.
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const students = [
    { id: "s1", firstName: "Annie", lastName: "Kowalski" },
    { id: "s2", firstName: "Marco", lastName: "Reyes" },
    { id: "s3", firstName: "Marcus", lastName: "Thompson" },
    { id: "s4", firstName: "Lila", lastName: "Chen" },
    { id: "s5", firstName: "Devon", lastName: "Park" },
    { id: "s6", firstName: "Imani", lastName: "Okafor" },
  ];
  for (const s of students) {
    store.upsertStudent({
      id: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      dateOfBirth: "2017-01-01",
      grade: "3",
      homeLanguage: "English",
      fieCompletedOn: "2026-04-01",
    });
  }
  await db.insert(caseManagerships).values(
    students.map((s, i) => ({
      id: `cm-mix-${String(i)}`,
      personId: "cm1",
      studentId: s.id,
    })),
  );
  await db.insert(familyMemberships).values(
    students.map((s, i) => ({
      id: `fm-mix-${String(i)}`,
      personId: "fam1",
      studentId: s.id,
    })),
  );
  await db.insert(teacherAssignments).values(
    students.map((s, i) => ({
      id: `ta-mix-${String(i)}`,
      personId: "set1",
      studentId: s.id,
    })),
  );
  await db.insert(studentPersonas).values([
    { id: "sp-mix-0", personId: "stu1", studentId: "s1" },
  ]);

  // Build six meetings; bypass createMeeting so we can set
  // scheduledAt + state directly. The meetings table requires
  // specific shape; for fixture purposes we use upsert via store
  // helpers.
  // Schedule (today): 9:00 (15min), 9:30 (30min), 10:30 (45min),
  // 13:00 (1hr), 13:30 (1hr; overlaps the 13:00), 16:00 (2hr).
  // Slots represent the meeting; calendar gets custom ends.
  const slots = [
    { studentId: "s1", hour: 9, minute: 0, durMin: 15 },
    { studentId: "s2", hour: 9, minute: 30, durMin: 30 },
    { studentId: "s3", hour: 10, minute: 30, durMin: 45 },
    { studentId: "s4", hour: 13, minute: 0, durMin: 60 },
    { studentId: "s5", hour: 13, minute: 30, durMin: 60 },
    { studentId: "s6", hour: 16, minute: 0, durMin: 120 },
  ];
  // Create each meeting via the domain action so the state-
  // machine + audit + persistence all run. Patch scheduledAt
  // after to the precise hour/minute we want.
  const meetingIds: string[] = [];
  for (const slot of slots) {
    const startDate = new Date(today);
    startDate.setHours(slot.hour, slot.minute, 0, 0);
    const created = await instance.serverActionRegistry.run<CreateMeetingOutput>(
      "meetings.createMeeting",
      {
        studentId: slot.studentId,
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
        scheduledAt: startDate.toISOString(),
      },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
    if (!created.ok) continue;
    meetingIds.push(created.value.meetingId);
    // Push to notice_pending state by sending notice.
    await instance.serverActionRegistry.run(
      "meetings.sendNotice",
      { meetingId: created.value.meetingId },
      { actor: "cm1", principal: { personId: "cm1", kind: "case_manager" } },
    );
  }

  // Publish events directly with the intended durations. We
  // skip publishAllMeetings (which would default to 1-hour
  // events) and the dispatcher's post-scenario republish is
  // also a no-op because we mark this scenario as
  // "self-published" by setting a flag (see below).
  try {
    const calendar = instance.apiRegistry.get(calendarApiRef);
    calendar.resetSourcePlugin("plugin-meetings");
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const mid = meetingIds[i];
      if (slot === undefined || mid === undefined) continue;
      const student = students[i];
      if (student === undefined) continue;
      const startDate = new Date(today);
      startDate.setHours(slot.hour, slot.minute, 0, 0);
      const endDate = new Date(
        startDate.getTime() + slot.durMin * 60 * 1000,
      );
      calendar.publishEvent({
        sourcePlugin: "plugin-meetings",
        sourceId: mid,
        kind: "meeting",
        title: `${student.firstName} ${student.lastName} — IEP meeting`,
        subtitle: `${String(slot.durMin)} min · Notice sent`,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        visibility: ["case_manager", "family", "special_ed_teacher"],
        attendeePersonIds: ["cm1", "fam1", "set1"],
        tone: "warn",
        drillRoute: `/meetings/${mid}`,
      });
    }
    // Mark this scenario as self-published so the dispatcher's
    // post-call republish is a no-op (it'd otherwise overwrite
    // the custom durations).
    skipNextCalendarRepublish = true;
  } catch {
    // Calendar not available — fixture still produced meetings.
  }

  return NextResponse.json({
    ok: true,
    scenario: "calendar-mixed-durations",
    studentIds: students.map((s) => s.id),
    slots,
  });
}
