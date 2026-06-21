import {
  type ARDRequiredRole,
  initialArdSnapshot,
  nextArdSnapshot,
} from "@iep/domain/machines";
import { eq } from "drizzle-orm";
import { createPostgresClient } from "../client";
import { classrooms } from "../schema/classroom";
import {
  communicationThreads,
  messageThreadReads,
  messages as threadMessages,
} from "../schema/communications";
import { consentRecords } from "../schema/consent";
import { graphEdges } from "../schema/graph";
import { goals, ieps, iepVersions, meetings } from "../schema/iep";
import { implementationNotices } from "../schema/notice";
import { priorWrittenNotices } from "../schema/pwn";
import { roleAssignments } from "../schema/role";
import { schools } from "../schema/school";
import { students } from "../schema/student";
import { users } from "../schema/user";
import { seedScenarios } from "./seed-scenarios";

// Dev seed: gives the admin app a non-empty list and the case app a
// teacher persona with a real student visibility set. Idempotent —
// guards on the deterministic seed admin email. All writes happen
// inside a single transaction so a mid-run failure leaves the DB
// untouched rather than half-seeded (the previous version stranded
// an admin row, making subsequent runs no-op against a broken state).
//
// Run with: pnpm --filter @iep/data db:seed:personas

const FIXTURE_SCHOOL = "Seed Elementary";
const FIXTURE_EMAILS = {
  admin: "seed-admin@example.test",
  teacher: "seed-teacher@example.test",
  caseManager: "seed-case-manager@example.test",
  guardian: "seed-guardian@example.test",
  specialist: "seed-specialist@example.test",
  auditor: "seed-auditor@example.test",
};

// Deterministic v4-shaped UUIDs for the six fixture students. Stable
// across fresh-seed builds so control-room workflow JSON can hardcode
// `/case-manager/students/<id>/...` paths and the integration test
// harness can refer to a known fixture without a DB lookup. Each UUID
// satisfies the v4 format constraints (M=4 in position 13, N=8 in
// position 17) so the postgres uuid type accepts them.
//
// Exported so any code that needs to address a fixture student by
// stable identifier (workflows, tests, dashboards) reads from one
// source.
export const FIXTURE_STUDENT_IDS = {
  ada: "11111111-1111-4111-8111-111111111111",
  grace: "22222222-2222-4222-8222-222222222222",
  margaret: "33333333-3333-4333-8333-333333333333",
  katherine: "44444444-4444-4444-8444-444444444444",
  hedy: "55555555-5555-4555-8555-555555555555",
  rosalind: "66666666-6666-4666-8666-666666666666",
} as const;

async function main() {
  const url = process.env.DATABASE_URL ??
    "postgres://postgres:postgres@localhost:5438/iep_app";
  const { db, client } = createPostgresClient(url);

  try {
    const existingAdmin = await db
      .select()
      .from(users)
      .where(eq(users.email, FIXTURE_EMAILS.admin));
    if (existingAdmin.length > 0) {
      console.log("seed-personas: fixtures already present; nothing to do.");
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [school] = await tx
        .insert(schools)
        .values({ name: FIXTURE_SCHOOL })
        .returning();

      const classroomRows = await tx
        .insert(classrooms)
        .values([
          { name: "Room 101", schoolId: school.id },
          { name: "Room 102", schoolId: school.id },
        ])
        .returning();
      const [classA, classB] = classroomRows;

      const studentRows = await tx
        .insert(students)
        .values([
          // Real-historical-figure-feeling names, mirroring the
          // prototype seed. Mix of grade levels exercises the
          // grade pill on the parent shell. IDs are deterministic so
          // workflows + tests can address each by stable identifier.
          { id: FIXTURE_STUDENT_IDS.ada, givenName: "Ada", familyName: "Lovelace", schoolId: school.id, grade: "4" },
          { id: FIXTURE_STUDENT_IDS.grace, givenName: "Grace", familyName: "Hopper", schoolId: school.id, grade: "3" },
          { id: FIXTURE_STUDENT_IDS.margaret, givenName: "Margaret", familyName: "Hamilton", schoolId: school.id, grade: "5" },
          { id: FIXTURE_STUDENT_IDS.katherine, givenName: "Katherine", familyName: "Johnson", schoolId: school.id, grade: "2" },
          { id: FIXTURE_STUDENT_IDS.hedy, givenName: "Hedy", familyName: "Lamarr", schoolId: school.id, grade: "6" },
          { id: FIXTURE_STUDENT_IDS.rosalind, givenName: "Rosalind", familyName: "Franklin", schoolId: school.id, grade: "4" },
        ])
        .returning();

      // Persona IDs are postgres-generated, not hardcoded. The control
      // room's preview iframe used to require deterministic UUIDs to
      // sign in via /api/session/persona?personId=...; it now passes
      // personaKind instead, and looks up the active role assignment
      // server-side. Nothing else in the workspace addresses a fixture
      // persona by ID, so determinism here would be cargo.
      const userRows = await tx
        .insert(users)
        .values([
          {
            email: FIXTURE_EMAILS.admin,
            givenName: "Avery",
            familyName: "Admin",
          },
          {
            email: FIXTURE_EMAILS.teacher,
            givenName: "Tina",
            familyName: "Teacher",
          },
          {
            email: FIXTURE_EMAILS.caseManager,
            givenName: "Casey",
            familyName: "Manager",
          },
          {
            email: FIXTURE_EMAILS.guardian,
            givenName: "Grant",
            familyName: "Guardian",
          },
          {
            email: FIXTURE_EMAILS.specialist,
            givenName: "Sage",
            familyName: "Specialist",
          },
          {
            email: FIXTURE_EMAILS.auditor,
            givenName: "Alex",
            familyName: "Auditor",
          },
        ])
        .returning();
      const [admin, teacher, caseManager, guardian, specialist, auditor] =
        userRows;

      await tx.insert(roleAssignments).values([
        {
          personId: admin.id,
          role: "administrator",
          scopeKind: "district",
          scopeId: null,
        },
        {
          personId: teacher.id,
          role: "teacher",
          scopeKind: "section",
          scopeId: classA.id,
        },
        {
          personId: caseManager.id,
          role: "case_manager",
          scopeKind: "school",
          scopeId: school.id,
        },
        {
          personId: guardian.id,
          role: "guardian",
          scopeKind: "student",
          scopeId: studentRows[0].id,
        },
        // Specialist: district-scoped read across evaluations; the
        // narrower per-evaluation assignment lives in the eval pipeline
        // itself once a REED is captured.
        {
          personId: specialist.id,
          role: "specialist",
          scopeKind: "district",
          scopeId: null,
        },
        // Auditor: district-scoped, read-only across the audit trail.
        // No graph edges; visibility derives from the rights model's
        // "auditor sees everything" branch.
        {
          personId: auditor.id,
          role: "auditor",
          scopeKind: "district",
          scopeId: null,
        },
      ]);

      // One IEP per student. The ARD state is staged so the demo lands
      // on a populated mix (proposed / notice_pending / in_meeting),
      // not six rows of "proposed". We drive the snapshot through the
      // machine API rather than constructing JSONB by hand — the
      // case-manager send_notice / convene_meeting actions take the
      // same path at runtime.
      const iepRows = await tx
        .insert(ieps)
        .values(
          studentRows.map((s) => ({ studentId: s.id })),
        )
        .returning();

      // Per-student ARD plan. requiredRoles is populated with the
      // standard four-role slate (see baselineRequiredRoles) so the
      // attendance UI renders something useful; the in_meeting
      // student walks record_attendance for every required role
      // before convene_meeting so the quorumGate guard is actually
      // satisfied. (Earlier seed left roles empty so the gate passed
      // vacuously; populating roles without walking attendance was a
      // CLAUDE.md "walk every guard on the persona's path" violation
      // and crashed `fixtures:build`.)
      type ArdStage = "proposed" | "notice_pending" | "in_meeting";
      const ardPlan: ArdStage[] = [
        "notice_pending", // Ada
        "notice_pending", // Grace
        "proposed", // Margaret
        "proposed", // Katherine
        "in_meeting", // Hedy
        "notice_pending", // Rosalind
      ];
      const now = new Date();
      const daysOut = (n: number): Date =>
        new Date(now.getTime() + n * 86_400_000);
      // Meeting offsets so each notice_pending row carries a distinct
      // scheduledAt for the case-manager landing table.
      const scheduledOffsets = [7, 10, 14];
      let notice_pending_idx = 0;

      // Baseline four required roles for an annual review. The
      // age + meeting-subtype calculator picks the real slate in
      // production; the seed uses the static baseline so the
      // attendance UI renders something useful.
      const baselineRequiredRoles: ARDRequiredRole[] = [
        "lea_representative",
        "parent",
        "gen_ed_teacher",
        "special_ed_teacher",
      ];
      const versionInserts = iepRows.map((iep, i) => {
        let snapshot = initialArdSnapshot({
          meetingId: "",
          subtype: "annual",
          requiredRoles: baselineRequiredRoles,
        });
        if (ardPlan[i] === "notice_pending" || ardPlan[i] === "in_meeting") {
          snapshot = nextArdSnapshot(snapshot, {
            type: "send_notice",
            sentAt: now.toISOString(),
            actorPersonId: caseManager.id,
          });
        }
        if (ardPlan[i] === "in_meeting") {
          // quorumGate at convene_meeting requires every requiredRole
          // to be either attended OR excused-with-agreement-on-file.
          // Walk record_attendance for the four baselineRequiredRoles
          // first; map each to the closest available seeded persona
          // (the seed has four canonical users so non-LEA/parent/
          // gen-ed roles reuse caseManager).
          const attendeeForRole = (role: ARDRequiredRole): string => {
            if (role === "lea_representative") return admin.id;
            if (role === "parent") return guardian.id;
            if (role === "gen_ed_teacher") return teacher.id;
            return caseManager.id;
          };
          for (const role of baselineRequiredRoles) {
            snapshot = nextArdSnapshot(snapshot, {
              type: "record_attendance",
              actorPersonId: caseManager.id,
              participantUpdate: {
                personId: attendeeForRole(role),
                requiredRole: role,
                attendedAt: now.toISOString(),
              },
            });
          }
          snapshot = nextArdSnapshot(snapshot, {
            type: "convene_meeting",
            conveneAt: now.toISOString(),
            actorPersonId: caseManager.id,
          });
        }
        return {
          iepId: iep.id,
          versionNumber: 1,
          approvalState: "draft" as const,
          currentSnapshot: snapshot as never,
        };
      });

      const versionRows = await tx
        .insert(iepVersions)
        .values(versionInserts)
        .returning();

      // Meetings rows for every IEP past `proposed`. The case-manager
      // prep page reads noticeSentAt + scheduledAt directly from this
      // table — without it the hero `Notice` stat shows "Not sent"
      // even though the snapshot machine state says otherwise.
      type NewMeeting = typeof meetings.$inferInsert;
      const meetingInserts: NewMeeting[] = [];
      for (let i = 0; i < ardPlan.length; i++) {
        if (ardPlan[i] === "proposed") continue;
        const offset =
          ardPlan[i] === "notice_pending"
            ? scheduledOffsets[notice_pending_idx++] ?? 7
            : 0; // in_meeting: scheduledAt = today
        meetingInserts.push({
          iepVersionId: versionRows[i].id,
          subtype: "annual",
          noticeSentAt: now,
          scheduledAt: daysOut(offset),
        });
      }
      if (meetingInserts.length > 0) {
        await tx.insert(meetings).values(meetingInserts);
      }

      // Graph edges. TEACHES + ENROLLED_IN drive the teacher shell;
      // CASE_MANAGES + HAS_ACTIVE_IEP let the case_manager persona
      // resolve student → iep_version in canPerform / deriveVisibility.
      // GUARDIAN_OF wires the parent shell.
      const edgesToInsert: Array<typeof graphEdges.$inferInsert> = [
        {
          predicate: "TEACHES",
          subjectKind: "person",
          subjectId: teacher.id,
          objectKind: "section",
          objectId: classA.id,
        },
        {
          predicate: "GUARDIAN_OF",
          subjectKind: "person",
          subjectId: guardian.id,
          objectKind: "student",
          objectId: studentRows[0].id,
        },
      ];
      // Spread the 6 students across the two classrooms so the
      // teacher persona sees more than one row. Even indices land in
      // classA (which the seed teacher teaches), odd indices in classB.
      for (let i = 0; i < studentRows.length; i++) {
        edgesToInsert.push({
          predicate: "ENROLLED_IN",
          subjectKind: "student",
          subjectId: studentRows[i].id,
          objectKind: "section",
          objectId: i % 2 === 0 ? classA.id : classB.id,
        });
      }
      // Case manager covers every seeded student so the case-manager
      // shell shows a full mix of ARD states + goal-validation outcomes.
      for (const s of studentRows) {
        edgesToInsert.push({
          predicate: "CASE_MANAGES",
          subjectKind: "person",
          subjectId: caseManager.id,
          objectKind: "student",
          objectId: s.id,
        });
      }
      // Specialist serves Ada — drives deriveVisibility's specialist
      // branch (PROVIDES_SERVICE_TO → student) so the REED form at
      // /specialist/evaluations/<id>/reed is reachable. Without this,
      // scope.studentIds is empty and the page 404s.
      edgesToInsert.push({
        predicate: "PROVIDES_SERVICE_TO",
        subjectKind: "person",
        subjectId: specialist.id,
        objectKind: "student",
        objectId: studentRows[0].id,
      });
      // HAS_ACTIVE_IEP per (student, iep_version) — required for
      // resolveStudentForIepVersion in @iep/domain/rights.
      for (let i = 0; i < studentRows.length; i++) {
        edgesToInsert.push({
          predicate: "HAS_ACTIVE_IEP",
          subjectKind: "student",
          subjectId: studentRows[i].id,
          objectKind: "iep_version",
          objectId: versionRows[i].id,
        });
      }

      // Goals — three distinct setups to exercise the OBL-011 gate:
      //
      //   studentRows[0] (Ada)      : two complete goals → gate passes
      //   studentRows[1] (Grace)    : one partial goal   → gate fails specifically
      //   studentRows[2] (Margaret) : no goals           → gate fails with "no goals" reason
      const adaIep = versionRows[0].id;
      const graceIep = versionRows[1].id;

      const insertedGoals = await tx
        .insert(goals)
        .values([
          // Ada — two complete goals.
          {
            iepVersionId: adaIep,
            domain: "reading",
            statement:
              "Reading comprehension: identify main idea in grade-level text.",
            baseline: "Identifies main idea in 30% of grade-level passages",
            target: "Identifies main idea in 80% of grade-level passages",
            measurementMethod: "weekly curriculum-based probe",
            reportingCadence: "weekly",
            ownerKind: "person",
            ownerId: caseManager.id,
            metadata: {
              fields: {
                timeframe: "By the end of the 36-week IEP cycle",
                conditions: "Given a 4th-grade-level passage",
                behavior: "the student will identify the main idea",
                criterion: "with 80% accuracy across 4 of 5 weekly probes",
              },
            },
          },
          {
            iepVersionId: adaIep,
            domain: "math",
            statement: "Math fluency: multi-digit addition with regrouping.",
            baseline: "Solves 40% of multi-digit addition problems correctly",
            target: "Solves 85% of multi-digit addition problems correctly",
            measurementMethod: "biweekly timed probe",
            reportingCadence: "biweekly",
            ownerKind: "person",
            ownerId: caseManager.id,
            metadata: {
              fields: {
                timeframe: "By the end of the 36-week IEP cycle",
                conditions: "Given 10 multi-digit addition problems",
                behavior: "the student will compute correctly",
                criterion: "with 85% accuracy across 3 consecutive probes",
              },
            },
          },
          // Grace — one deliberately partial goal: missing baseline + criterion.
          {
            iepVersionId: graceIep,
            domain: "social-emotional",
            statement: "Self-regulation: identify and request a calming break.",
            baseline: null, // missing — OBL-011 will flag
            target: "Independently requests a break 4 of 5 opportunities",
            measurementMethod: "daily structured observation",
            reportingCadence: "weekly",
            ownerKind: "person",
            ownerId: caseManager.id,
            metadata: {
              fields: {
                timeframe: "By the end of the 36-week IEP cycle",
                conditions: "Given a stressor in the classroom",
                behavior: "the student will request a calming break",
                // criterion intentionally missing — OBL-011 will flag
              },
            },
          },
        ])
        .returning();

      // iep_version CONTAINS goal — required for resolveStudentForGoal
      // in @iep/domain/rights to walk goal → iep_version → student.
      // case_manager RESPONSIBLE_FOR goal — required for the
      // measurement.create canPerform check in a follow-up iteration.
      for (const g of insertedGoals) {
        edgesToInsert.push({
          predicate: "CONTAINS",
          subjectKind: "iep_version",
          subjectId: g.iepVersionId,
          objectKind: "goal",
          objectId: g.id,
        });
        edgesToInsert.push({
          predicate: "RESPONSIBLE_FOR",
          subjectKind: "person",
          subjectId: caseManager.id,
          objectKind: "goal",
          objectId: g.id,
        });
      }

      // MUST_BE_INFORMED_OF — a couple of recipients per IEP version
      // that has progressed past `proposed`, with no acknowledged
      // implementation notice. This is what lights up the /compliance
      // "Missing acknowledgments" table. The teacher (implements
      // supports/services) and the guardian (must receive PWN) are the
      // canonical recipients.
      for (let i = 0; i < ardPlan.length; i++) {
        if (ardPlan[i] === "proposed") continue;
        edgesToInsert.push({
          predicate: "MUST_BE_INFORMED_OF",
          subjectKind: "person",
          subjectId: teacher.id,
          objectKind: "iep_version",
          objectId: versionRows[i].id,
          sourceRef: "implements supports + services",
        });
        // Ada's IEP is the guardian's child — add a notice obligation
        // there too so /compliance shows multiple rows.
        if (i === 0) {
          edgesToInsert.push({
            predicate: "MUST_BE_INFORMED_OF",
            subjectKind: "person",
            subjectId: guardian.id,
            objectKind: "iep_version",
            objectId: versionRows[i].id,
            sourceRef: "guardian (PWN)",
          });
        }
      }

      await tx.insert(graphEdges).values(edgesToInsert);

      // Pending consents addressed to the guardian — these light up
      // the /parent "Pending consents" stat and surface DisclosureCard
      // tiles on the family home.
      await tx.insert(consentRecords).values([
        {
          studentId: studentRows[0].id,
          consentingPartyPersonId: guardian.id,
          consentingPartyKind: "guardian",
          consentType: "reevaluation",
          status: "requested",
          requestedAt: now,
        },
        {
          studentId: studentRows[0].id,
          consentingPartyPersonId: guardian.id,
          consentingPartyKind: "guardian",
          consentType: "records_release",
          status: "requested",
          requestedAt: now,
        },
      ]);

      // Implementation notices for the MUST_BE_INFORMED_OF edges
      // above, intentionally left unacknowledged so /compliance shows
      // the "Missing acknowledgments" table rather than the all-clear
      // TrustSignal.
      type NewImplementationNotice =
        typeof implementationNotices.$inferInsert;
      const noticeInserts: NewImplementationNotice[] = [];
      for (let i = 0; i < ardPlan.length; i++) {
        if (ardPlan[i] === "proposed") continue;
        noticeInserts.push({
          iepVersionId: versionRows[i].id,
          recipientPersonId: teacher.id,
          responsibilityRef: "implements supports + services",
          channel: "in_app",
          status: "delivered",
          deliveredAt: now,
        });
      }
      // One implementation notice addressed to the guardian for Ada's
      // current iep_version. Exercises journey #6 (guardian-
      // acknowledges-notice): the guardian sees notice-pending on
      // their landing queue, opens it, acknowledges, and the row
      // disappears. The teacher notices above stay separate (they
      // exercise OBL-064 implementation-team-must-be-informed; the
      // family notice is the §300.322 update-the-parent regime).
      noticeInserts.push({
        iepVersionId: versionRows[0].id,
        recipientPersonId: guardian.id,
        responsibilityRef: "review and acknowledge plan update",
        channel: "in_app",
        status: "delivered",
        deliveredAt: now,
      });
      if (noticeInserts.length > 0) {
        await tx.insert(implementationNotices).values(noticeInserts);
      }

      // One drafted Prior Written Notice on Ada Lovelace — exercises
      // OBL-014 lifecycle (drafted → delivered → acknowledged) end to
      // end through journey #3. Seven §300.503(b) fields filled with
      // realistic copy so validatePwn admits the send. Spanish-route
      // gate doesn't fire (parentLanguage='en').
      await tx.insert(priorWrittenNotices).values({
        studentId: studentRows[0].id,
        triggerEvent: "propose_change",
        triggerScope: "placement",
        status: "drafted",
        actionDescription:
          "Propose adding 30 minutes per week of small-group reading support, delivered in Ada's general-education classroom by the special-education teacher.",
        rationale:
          "Ada is reading 12 months below grade level on the recent universal screener. The team believes targeted small-group instruction within her existing classroom will close the gap without removing her from peer instruction.",
        evaluationBasis: [
          {
            kind: "universal_screener",
            reference: "DIBELS 8 mid-year benchmark 2026-04-08",
          },
          {
            kind: "classroom_observation",
            reference:
              "Ms. Teacher's small-group ELA notes 2026-03-15 through 2026-04-22",
          },
        ],
        proceduralSafeguardsStatement:
          "You have rights under IDEA Part B (34 CFR §300.500–536). A full procedural safeguards notice was sent in your preferred language and is also available on the family portal.",
        parentAssistanceSources:
          "Region 10 ESC Parent Liaison · 555-0101 · parents@region10.example. Disability Rights Texas · 800-252-9108.",
        optionsConsidered: [
          {
            option:
              "Continue current supports without change and review at the next progress report",
            reasonRejected:
              "Progress on reading fluency has been flat for two consecutive grading periods despite tier-2 classroom interventions.",
          },
          {
            option:
              "Pull Ada out for daily 30-minute one-on-one reading support",
            reasonRejected:
              "Removing Ada from peer instruction does not match the team's least-restrictive-environment goal, and the small-group format already worked for similar students in this class.",
          },
        ],
        otherRelevantFactors:
          "Ada attends school regularly (96% attendance) and is engaged in classroom activities. The proposed support adds to current instruction; it does not replace any service Ada is receiving.",
        parentLanguage: "en",
        proposedEffectiveDate: now.toISOString().slice(0, 10),
        draftedByPersonId: caseManager.id,
      });

      // Communication threads — three conversations on Ada (the
      // guardian's child), with different ages and read states so the
      // family-messaging surface renders an unread row, a read row,
      // and an older read row out of the box. Copy is dignified +
      // person-first; no acronyms, no §-citations.
      const ada = studentRows[0];
      const hoursAgo = (h: number): Date =>
        new Date(now.getTime() - h * 3600_000);

      type ThreadSeed = {
        subject: string;
        topic: string | null;
        ageHours: number;
        readByGuardian: "unread" | "read-just-now" | "read-older";
        messages: Array<{
          fromCaseManager: boolean;
          offsetHoursFromThreadStart: number;
          body: string;
        }>;
      };

      const threadSeeds: ThreadSeed[] = [
        {
          subject: "How Ada's reading is going this week",
          topic: "Weekly progress check-in",
          ageHours: 18,
          readByGuardian: "unread",
          messages: [
            {
              fromCaseManager: true,
              offsetHoursFromThreadStart: 0,
              body:
                "Hi — just a quick note that Ada has been picking up the main idea in our shared reading more consistently this week. She self-corrected twice yesterday without a prompt, which is new. We'll keep the same passage difficulty for one more week before we step up.",
            },
            {
              fromCaseManager: true,
              offsetHoursFromThreadStart: 1,
              body:
                "Let me know if you'd like a copy of the passage we used. Happy to send it over before our next check-in.",
            },
          ],
        },
        {
          subject: "Confirming Friday's morning drop-off plan",
          topic: "Logistics",
          ageHours: 30,
          readByGuardian: "read-just-now",
          messages: [
            {
              fromCaseManager: true,
              offsetHoursFromThreadStart: 0,
              body:
                "Wanted to confirm that Friday's small-group session moves to 9:15 instead of 9:00. Same room. You can drop Ada at the front office at 9:10 and she'll walk back herself — she's done it twice now and feels good about it.",
            },
          ],
        },
        {
          subject: "Photos from the science fair",
          topic: null,
          ageHours: 144,
          readByGuardian: "read-older",
          messages: [
            {
              fromCaseManager: true,
              offsetHoursFromThreadStart: 0,
              body:
                "A few shots from Ada's table at the science fair last Thursday. She walked three judges through her project and didn't need a prompt for the explanation step. We were proud of her.",
            },
          ],
        },
      ];

      const threadInserts = threadSeeds.map((t) => ({
        studentId: ada.id,
        subject: t.subject,
        topic: t.topic,
        status: "open" as const,
        createdByUserId: caseManager.id,
        createdAt: hoursAgo(t.ageHours),
        lastMessageAt: hoursAgo(
          t.ageHours - Math.max(...t.messages.map((m) => m.offsetHoursFromThreadStart)),
        ),
      }));
      const threadRows = await tx
        .insert(communicationThreads)
        .values(threadInserts)
        .returning();

      type NewThreadMessage = typeof threadMessages.$inferInsert;
      const messageInserts: NewThreadMessage[] = [];
      for (let i = 0; i < threadSeeds.length; i++) {
        const seed = threadSeeds[i];
        const thread = threadRows[i];
        const threadStart = hoursAgo(seed.ageHours);
        for (const m of seed.messages) {
          messageInserts.push({
            threadId: thread.id,
            senderUserId: m.fromCaseManager ? caseManager.id : guardian.id,
            sentAt: new Date(
              threadStart.getTime() +
                m.offsetHoursFromThreadStart * 3600_000,
            ),
            channel: "in_app",
            body: m.body,
          });
        }
      }
      await tx.insert(threadMessages).values(messageInserts);

      // Read receipts — one read just before the latest message
      // (counts as read), one stamped at the messages' arrival
      // (also read), and the first seed left without a row so the
      // unread state surfaces on the courtyard row.
      type NewRead = typeof messageThreadReads.$inferInsert;
      const readInserts: NewRead[] = [];
      for (let i = 0; i < threadSeeds.length; i++) {
        const seed = threadSeeds[i];
        const thread = threadRows[i];
        if (seed.readByGuardian === "unread") continue;
        const stampOffset =
          seed.readByGuardian === "read-just-now" ? -0.5 : 0; // hours
        readInserts.push({
          threadId: thread.id,
          userId: guardian.id,
          lastReadAt: new Date(
            thread.lastMessageAt.getTime() - stampOffset * 3600_000,
          ),
        });
      }
      if (readInserts.length > 0) {
        await tx.insert(messageThreadReads).values(readInserts);
      }

      // Twelve scenario meetings + their seeded audit chains. Lives on
      // synthetic students so they don't muddy the persona caseload.
      // Idempotent on the deterministic per-slug ids — runs once even
      // though the surrounding transaction is single-shot.
      const scenarioResult = await seedScenarios(tx, {
        schoolId: school.id,
        actorUserId: caseManager.id,
      });

      return {
        schoolName: school.name,
        schoolId: school.id,
        classA: classA.name,
        classB: classB.name,
        studentCount: studentRows.length,
        iepCount: iepRows.length,
        edgeCount: edgesToInsert.length,
        goalCount: insertedGoals.length,
        meetingCount: meetingInserts.length,
        consentCount: 2,
        noticeCount: noticeInserts.length,
        threadCount: threadRows.length,
        messageCount: messageInserts.length,
        readReceiptCount: readInserts.length,
        scenarioCount: scenarioResult.seeded,
        ardPlan,
      };
    });

    console.log("seed-personas:");
    console.log(`  school:        ${result.schoolName} (${result.schoolId})`);
    console.log(`  classrooms:    ${result.classA}, ${result.classB}`);
    console.log(`  students:      ${result.studentCount}`);
    console.log(`  users:         admin, teacher, case_manager, guardian`);
    console.log(`  role grants:   4`);
    console.log(
      `  ieps:          ${result.iepCount} (ard mix: ${result.ardPlan.join(", ")})`,
    );
    console.log(`  meetings:      ${result.meetingCount} (per IEP past proposed)`);
    console.log(`  goals:         ${result.goalCount} (Ada: 2 complete; Grace: 1 partial; Margaret: 0 — exercises the OBL-011 gate)`);
    console.log(`  consents:      ${result.consentCount} pending (guardian)`);
    console.log(`  notices:       ${result.noticeCount} unacknowledged → /compliance shows rows`);
    console.log(
      `  messages:      ${result.threadCount} threads / ${result.messageCount} msgs / ${result.readReceiptCount} read marks → /parent/messages`,
    );
    console.log(
      `  scenarios:     ${result.scenarioCount} ARD scenarios seeded → /scenarios`,
    );
    console.log(`  graph edges:   ${result.edgeCount}`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error("seed-personas failed:", err);
  process.exit(1);
});
