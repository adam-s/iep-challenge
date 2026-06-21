/**
 * Seed the iep-messaging DB with the same shape as src/lib/feed/fixtures.ts —
 * 5 students, 6 staff, 6 threads + messages, 2 signature requests, 2
 * outbound notices, 4 deadlines. Plus a backfill of `domain_events` so the
 * activity stream renders the same lines the fixtures used to.
 *
 * Run: npm run db:reset && npm run db:migrate && npm run db:seed
 */
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";

const __dirname = dirname(fileURLToPath(import.meta.url));
import { getDb } from "./client";
import {
  communicationThreads,
  deadlines,
  domainEvents,
  messages,
  notices,
  persons,
  signatureRequests,
  students,
  tenants,
  threadParticipants,
} from "./schema";

const id = () => randomUUID();

async function main() {
  const db = getDb();

  // --- reset ----------------------------------------------------------------
  await db.execute(sql`
    TRUNCATE TABLE
      domain_events,
      deadlines,
      signature_requests,
      notices,
      messages,
      thread_participants,
      communication_threads,
      students,
      persons,
      tenants
    RESTART IDENTITY CASCADE
  `);

  // --- tenant + people -------------------------------------------------------
  const tenantId = id();
  await db.insert(tenants).values({
    id: tenantId,
    name: "Pecos ISD",
    slug: "pecos-isd",
  });

  const diana = id();
  const sarah = id();
  const yvette = id();
  const adminAlice = id();
  const evalElaine = id();
  const parentJordan = id();

  await db.insert(persons).values([
    {
      id: diana,
      tenantId,
      displayName: "Diana Patel",
      shortLabel: "CM",
      kind: "case_manager",
      preferredLanguage: "en",
    },
    {
      id: sarah,
      tenantId,
      displayName: "Sarah K.",
      shortLabel: "OT",
      kind: "specialist",
      preferredLanguage: "en",
    },
    {
      id: yvette,
      tenantId,
      displayName: "Yvette M.",
      shortLabel: "gen-ed",
      kind: "teacher",
      preferredLanguage: "en",
    },
    {
      id: adminAlice,
      tenantId,
      displayName: "Alice Owusu",
      shortLabel: "admin",
      kind: "administrator",
      preferredLanguage: "en",
    },
    {
      id: evalElaine,
      tenantId,
      displayName: "Elaine Park",
      shortLabel: "eval",
      kind: "evaluator",
      preferredLanguage: "en",
    },
    {
      id: parentJordan,
      tenantId,
      displayName: "M. Webb (parent)",
      shortLabel: "parent",
      kind: "guardian",
      preferredLanguage: "es",
    },
  ]);

  // --- students -------------------------------------------------------------
  const riley = id();
  const jordan = id();
  const maya = id();
  const tomas = id();
  const aisha = id();

  await db.insert(students).values([
    { id: riley, tenantId, displayName: "Riley Chen", parentNativeLanguage: "en" },
    { id: jordan, tenantId, displayName: "Jordan Webb", parentNativeLanguage: "es" },
    { id: maya, tenantId, displayName: "Maya Liu", parentNativeLanguage: "en" },
    { id: tomas, tenantId, displayName: "Tomás Reyes", parentNativeLanguage: "es" },
    { id: aisha, tenantId, displayName: "Aisha Singh", parentNativeLanguage: "en" },
  ]);

  // --- deadlines (Upcoming · this week strip) -------------------------------
  // Deadlines are anchored relative to a fixed "today" so the seed is stable.
  // We schedule today on Friday so the strip shows Mon/Tue/Thu/Fri of next
  // week — matching the fixture screenshot.
  const today = new Date();
  today.setHours(9, 0, 0, 0);
  const nextWeekday = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };

  await db.insert(deadlines).values([
    {
      tenantId,
      studentId: jordan,
      title: "ARD · annual review",
      dueAt: nextWeekday(3),
      ownerPersonId: diana,
    },
    {
      tenantId,
      studentId: maya,
      title: "Eval window closes",
      dueAt: nextWeekday(5),
      ownerPersonId: diana,
    },
    {
      tenantId,
      studentId: aisha,
      title: "Transfer records due",
      dueAt: nextWeekday(6),
      ownerPersonId: diana,
    },
    {
      tenantId,
      studentId: tomas,
      title: "Manifestation review",
      dueAt: nextWeekday(1),
      ownerPersonId: diana,
    },
  ]);

  // --- signature requests ---------------------------------------------------
  // Diana is the required reviewer on both (mock — in reality this would be
  // an administrator, but for the prototype the persona owns the surface).
  await db.insert(signatureRequests).values([
    {
      tenantId,
      studentId: riley,
      requiredReviewerPersonId: diana,
      draftedByPersonId: sarah,
      artifactKind: "pwn",
      verbLabel: "PWN — placement change",
      detail: "Drafted by Sarah K. · awaiting your sign-off",
      deadlineAt: nextWeekday(5),
      deadlineRubric: "5 school days before ARD",
      privacyTier: "formal_record",
      justification:
        "Admin signature required by §300.503(b) before PWN can be delivered.",
    },
    {
      tenantId,
      studentId: tomas,
      requiredReviewerPersonId: diana,
      draftedByPersonId: sarah,
      artifactKind: "mdr_rationale",
      verbLabel: "MDR rationale",
      detail: "IAES day 4 of 45 · cumulative discipline days: 9",
      deadlineAt: nextWeekday(7),
      deadlineRubric: "before MDR meeting",
      privacyTier: "formal_record",
      justification:
        "Manifestation determination signature required by §300.530(e).",
    },
  ]);

  // --- notices (awaiting acknowledgement) -----------------------------------
  const tenDaysAgo = new Date();
  tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
  const eightDaysAgo = new Date();
  eightDaysAgo.setDate(eightDaysAgo.getDate() - 8);

  await db.insert(notices).values([
    {
      tenantId,
      studentId: riley,
      authoredByPersonId: diana,
      recipientPersonId: parentJordan, // (reusing parent person — prototype)
      kind: "pwn",
      verbLabel: "placement change",
      detail: "Delivered Mar 3 · 10 days unacknowledged",
      privacyTier: "family_visible",
      deliveredAt: tenDaysAgo,
      daysOutstanding: 10,
    },
    {
      tenantId,
      studentId: aisha,
      authoredByPersonId: diana,
      recipientPersonId: yvette,
      kind: "briefing",
      verbLabel: "service-plan update",
      detail: "Yvette M. (gen-ed) not yet acknowledged briefing · §300.323(d)",
      privacyTier: "district_internal",
      deliveredAt: eightDaysAgo,
      daysOutstanding: 8,
    },
  ]);

  // --- threads + participants + messages ------------------------------------
  // Thread 1: OT progress thread for Maya — has a @Diana mention.
  const tMayaOt = id();
  await db.insert(communicationThreads).values({
    id: tMayaOt,
    tenantId,
    studentId: maya,
    subject: "OT progress thread",
    privacyTier: "district_internal",
    createdBy: sarah,
    lastActivityAt: hoursAgo(2),
  });
  await db.insert(threadParticipants).values([
    { tenantId, threadId: tMayaOt, personId: sarah, lastReadAt: hoursAgo(2) },
    { tenantId, threadId: tMayaOt, personId: diana, lastReadAt: hoursAgo(24) },
  ]);
  await db.insert(messages).values({
    tenantId,
    threadId: tMayaOt,
    senderPersonId: sarah,
    sentAt: hoursAgo(2),
    body: '@Diana — is the new accommodation in effect?',
    mentions: [diana],
  });

  // Thread 2: Jordan annual review prep — family-visible, Spanish translation pending.
  const tJordanArd = id();
  await db.insert(communicationThreads).values({
    id: tJordanArd,
    tenantId,
    studentId: jordan,
    subject: "annual review",
    privacyTier: "family_visible",
    createdBy: diana,
    meetingDate: nextWeekday(3),
    lastActivityAt: hoursAgo(20),
  });
  await db.insert(threadParticipants).values([
    { tenantId, threadId: tJordanArd, personId: diana, lastReadAt: hoursAgo(1) },
    { tenantId, threadId: tJordanArd, personId: parentJordan, lastReadAt: null },
  ]);
  await db.insert(messages).values({
    tenantId,
    threadId: tJordanArd,
    senderPersonId: diana,
    sentAt: hoursAgo(20),
    body: "Parent confirmed attendance · agenda not yet shared",
  });

  // Thread 3: Tomás behavior plan revision — internal, pinned context.
  const tTomasBhp = id();
  await db.insert(communicationThreads).values({
    id: tTomasBhp,
    tenantId,
    studentId: tomas,
    subject: "Behavior plan revision",
    privacyTier: "district_internal",
    createdBy: diana,
    lastActivityAt: hoursAgo(36),
  });
  await db.insert(threadParticipants).values([
    { tenantId, threadId: tTomasBhp, personId: diana, lastReadAt: hoursAgo(36) },
    { tenantId, threadId: tTomasBhp, personId: sarah, lastReadAt: hoursAgo(36) },
    { tenantId, threadId: tTomasBhp, personId: adminAlice, lastReadAt: hoursAgo(36) },
    { tenantId, threadId: tTomasBhp, personId: evalElaine, lastReadAt: hoursAgo(36) },
  ]);
  for (let i = 0; i < 7; i++) {
    await db.insert(messages).values({
      tenantId,
      threadId: tTomasBhp,
      senderPersonId: i % 2 === 0 ? diana : sarah,
      sentAt: hoursAgo(36 + i),
      body: `Discussion turn ${i + 1}`,
    });
  }

  // Thread 4: Annual-review prep — Jordan (different from ARD thread, for pinned).
  // Actually re-use tJordanArd by ensuring 11 messages.
  for (let i = 0; i < 10; i++) {
    await db.insert(messages).values({
      tenantId,
      threadId: tJordanArd,
      senderPersonId: i % 3 === 0 ? diana : i % 3 === 1 ? sarah : parentJordan,
      sentAt: hoursAgo(20 + i),
      body: `prep turn ${i + 1}`,
    });
  }

  // Thread 5: OT progress for Maya — already exists; pad to 22 messages.
  for (let i = 0; i < 21; i++) {
    await db.insert(messages).values({
      tenantId,
      threadId: tMayaOt,
      senderPersonId: i % 2 === 0 ? sarah : diana,
      sentAt: hoursAgo(2 + (i + 1) * 6),
      body: `OT turn ${i + 1}`,
    });
  }

  // --- domain events (the activity-stream backfill) ------------------------
  // Past tense, verb-led, scoped to a student. These render in "Recent
  // activity on your panel."
  const fourteenMinAgo = minutesAgo(14);
  const oneHourAgo = hoursAgo(1);
  const threeHoursAgo = hoursAgo(3);
  const yesterday = hoursAgo(28);

  await db.insert(domainEvents).values([
    {
      tenantId,
      ts: fourteenMinAgo,
      actorPersonId: yvette,
      verb: "pwn.acknowledged",
      subjectKind: "notice",
      studentId: riley,
      narration: "Yvette acknowledged Riley's placement-change PWN",
      privacyTier: "district_internal",
    },
    {
      tenantId,
      ts: oneHourAgo,
      actorPersonId: parentJordan,
      verb: "thread.reply_posted",
      subjectKind: "communication_thread",
      subjectId: tJordanArd,
      studentId: jordan,
      narration: "Parent of Maya replied in annual-review prep",
      privacyTier: "family_visible",
    },
    {
      tenantId,
      ts: threeHoursAgo,
      actorPersonId: adminAlice,
      verb: "discipline.incident_logged",
      subjectKind: "student",
      subjectId: tomas,
      studentId: tomas,
      narration: "Discipline incident logged for Tomás (3 cumul. days)",
      privacyTier: "district_internal",
    },
    {
      tenantId,
      ts: yesterday,
      actorPersonId: sarah,
      verb: "thread.closed",
      subjectKind: "communication_thread",
      studentId: aisha,
      narration: "Sarah K. closed OT goal-update thread for Aisha",
      privacyTier: "district_internal",
    },
  ]);

  // --- snapshot of seeded ids for tests / scripts ---------------------------
  const snap = {
    tenantId,
    personas: { diana, sarah, yvette, adminAlice, evalElaine, parentJordan },
    students: { riley, jordan, maya, tomas, aisha },
    threads: { tMayaOt, tJordanArd, tTomasBhp },
  };
  writeFileSync(
    resolve(__dirname, "seed-snapshot.json"),
    JSON.stringify(snap, null, 2),
  );

  console.log("seeded:");
  console.log(`  tenant       ${tenantId}`);
  console.log(`  personas     ${Object.keys(snap.personas).length}`);
  console.log(`  students     ${Object.keys(snap.students).length}`);
  console.log(`  threads      ${Object.keys(snap.threads).length}`);
  console.log(`  notices      2`);
  console.log(`  sig requests 2`);
  console.log(`  deadlines    4`);
  console.log(`  events       4`);
}

function hoursAgo(h: number): Date {
  const d = new Date();
  d.setHours(d.getHours() - h);
  return d;
}

function minutesAgo(m: number): Date {
  const d = new Date();
  d.setMinutes(d.getMinutes() - m);
  return d;
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
