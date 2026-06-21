import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  behaviorObservations,
  evaluations,
  goals,
  ieps,
  iepVersions,
  progressReportEntries,
  progressReports,
  recordsRequests,
  supportObligations,
  students,
  users,
} from "../schema";

// Classroom-data seed — populates the surfaces that otherwise render as
// empty-state on a fresh db:reset:
//
//   • support_obligations for Ada's plan — exercises
//     /teacher/accommodations and /case-manager/students/[id]
//   • behavior_observations for Ada over 3 days — exercises
//     /case-manager/observations and /teacher/log/behavior history
//   • one finalized progress_report + per-goal entries for Ada —
//     exercises /case-manager/students/[id]/progress-reports
//     and /parent/progress
//
// Idempotent: re-running skips rows that already exist (matched by
// description/narrative/window). Safe to run after every seed cycle.

async function main(): Promise<void> {
  const url =
    process.env.DATABASE_URL ??
    "postgres://postgres:postgres@localhost:5438/iep_app";
  const client = postgres(url);
  const db = drizzle(client);

  try {
    const studentRows = await db.select().from(students);
    const ada = studentRows.find(
      (s) => s.givenName === "Ada" && s.familyName === "Lovelace",
    );
    if (!ada) {
      console.log(
        "seed-classroom-data: Ada Lovelace not found — run db:seed:personas first.",
      );
      return;
    }

    const userRows = await db.select().from(users);
    const casey = userRows.find(
      (u) => u.givenName === "Casey" && u.familyName === "Manager",
    );
    const tina = userRows.find(
      (u) => u.givenName === "Tina" && u.familyName === "Teacher",
    );
    if (!casey || !tina) {
      console.log(
        "seed-classroom-data: Casey or Tina not found — run db:seed:personas first.",
      );
      return;
    }

    // Find Ada's IEP version
    const adaIep = (await db.select().from(ieps).where(eq(ieps.studentId, ada.id)))[0];
    if (!adaIep) {
      console.log("seed-classroom-data: Ada has no IEP — nothing to seed.");
      return;
    }
    const adaVersion = (
      await db
        .select()
        .from(iepVersions)
        .where(eq(iepVersions.iepId, adaIep.id))
    )[0];
    if (!adaVersion) {
      console.log("seed-classroom-data: Ada's IEP has no version.");
      return;
    }

    // --- ensure audit-fixture student is named (was "First Last") ---
    // The /audit/resource/student/<id> snapshot pins on this UUID. The
    // student row was hand-typed in an earlier session and never folded
    // into a seed; a fresh db:reset would lose it entirely. Idempotent
    // upsert with a real STEM-women name (Mary Jackson, NASA
    // mathematician — fits the rest of the seeded cohort).
    const AUDIT_FIXTURE_STUDENT_ID = "eb369154-2ca8-4849-a2a0-a2d171c2e916";
    const fixtureRow = studentRows.find(
      (s) => s.id === AUDIT_FIXTURE_STUDENT_ID,
    );
    if (!fixtureRow) {
      const adaSchool = ada.schoolId;
      await db.insert(students).values({
        id: AUDIT_FIXTURE_STUDENT_ID,
        givenName: "Mary",
        familyName: "Jackson",
        grade: "1",
        schoolId: adaSchool,
      });
      console.log(
        "seed-classroom-data: created audit-fixture student Mary Jackson",
      );
    } else if (
      fixtureRow.givenName === "First" &&
      fixtureRow.familyName === "Last"
    ) {
      await db
        .update(students)
        .set({ givenName: "Mary", familyName: "Jackson", grade: "1" })
        .where(eq(students.id, AUDIT_FIXTURE_STUDENT_ID));
      console.log(
        "seed-classroom-data: renamed audit-fixture student First Last → Mary Jackson",
      );
    }

    // --- promote Ada's IEP to effective ---
    // Without this every surface gated on approvalState === "effective"
    // (the amendment wizard, transfer-of-rights notice, comparable-
    // services count, …) renders an empty-state on a fresh db:reset.
    // Ada is the canonical persona-walk student; her plan needs to be
    // walkable end-to-end. Idempotent on already-effective rows.
    if (adaVersion.approvalState !== "effective") {
      const effectiveAt = adaVersion.effectiveAt ?? new Date();
      await db
        .update(iepVersions)
        .set({ approvalState: "effective", effectiveAt })
        .where(eq(iepVersions.id, adaVersion.id));
      console.log(
        `seed-classroom-data: promoted Ada's IEP version ${adaVersion.id} from ` +
          `${adaVersion.approvalState} → effective (effective_at=${effectiveAt.toISOString()})`,
      );
      adaVersion.approvalState = "effective";
      adaVersion.effectiveAt = effectiveAt;
    } else {
      console.log(
        "seed-classroom-data: Ada's IEP is already effective; skipping promotion.",
      );
    }

    // --- supports ---
    const existingSupports = await db
      .select()
      .from(supportObligations)
      .where(eq(supportObligations.iepVersionId, adaVersion.id));
    if (existingSupports.length === 0) {
      await db.insert(supportObligations).values([
        {
          iepVersionId: adaVersion.id,
          supportType: "accommodation",
          description: "Extended time on assessments (1.5x)",
          frequency: "All assessments",
          settingScope: "gen ed + special ed",
        },
        {
          iepVersionId: adaVersion.id,
          supportType: "accommodation",
          description: "Preferential seating near the teacher",
          frequency: "Daily",
          settingScope: "gen ed",
        },
        {
          iepVersionId: adaVersion.id,
          supportType: "accommodation",
          description: "Visual schedule + checklists for multi-step tasks",
          frequency: "Daily",
          settingScope: "gen ed + special ed",
        },
        {
          iepVersionId: adaVersion.id,
          supportType: "supplementary_aid",
          description: "Math fact reference chart",
          frequency: "Math instruction + assessments",
          settingScope: "gen ed",
        },
        {
          iepVersionId: adaVersion.id,
          supportType: "modification",
          description: "Reduced number of homework problems (50%)",
          frequency: "Daily homework",
          settingScope: "home",
        },
        {
          iepVersionId: adaVersion.id,
          supportType: "assistive_technology",
          description: "Reading pen (C-Pen) for grade-level texts",
          frequency: "As needed during independent reading",
          settingScope: "gen ed",
        },
        {
          iepVersionId: adaVersion.id,
          supportType: "support_for_school_personnel",
          description: "Quarterly consultation between sped + gen-ed teachers",
          frequency: "4 × 30 min per year",
          settingScope: "gen ed staff PLC",
        },
      ]);
      console.log("seed-classroom-data: +7 supports for Ada");
    } else {
      console.log(
        `seed-classroom-data: supports already on file (${existingSupports.length}); skipping.`,
      );
    }

    // --- observations ---
    const existingObs = await db
      .select()
      .from(behaviorObservations)
      .where(eq(behaviorObservations.studentId, ada.id));
    if (existingObs.length === 0) {
      const now = new Date();
      const day = (d: number, h: number, m: number): Date => {
        const t = new Date(now);
        t.setUTCDate(t.getUTCDate() - d);
        t.setUTCHours(h, m, 0, 0);
        return t;
      };
      await db.insert(behaviorObservations).values([
        {
          studentId: ada.id,
          authorPersonId: tina.id,
          occurredAt: day(2, 9, 30),
          antecedent: "Asked to read aloud in literature circle",
          behavior: "Refused, put head down",
          consequence:
            "Teacher offered to switch to silent reading; Ada accepted",
          durationSeconds: 180,
          intensity: 2,
        },
        {
          studentId: ada.id,
          authorPersonId: tina.id,
          occurredAt: day(2, 13, 15),
          antecedent: "Independent math practice — multi-digit subtraction",
          behavior:
            'Verbally frustrated ("I cannot do this"), pencil-tapping',
          consequence:
            "Teacher provided fact chart + paired with peer; Ada completed 4 problems",
          durationSeconds: 420,
          intensity: 3,
        },
        {
          studentId: ada.id,
          authorPersonId: tina.id,
          occurredAt: day(1, 10, 0),
          antecedent: "Group science lab with new partners",
          behavior: "Withdrew, looked at floor, refused to handle materials",
          consequence: "Re-paired with familiar peer; Ada engaged with materials",
          durationSeconds: 300,
          intensity: 2,
        },
        {
          studentId: ada.id,
          authorPersonId: tina.id,
          occurredAt: day(1, 14, 45),
          antecedent: "End-of-day transition to dismissal",
          behavior: "Loud verbal protest about jacket location",
          consequence: "Teacher used visual schedule; Ada calmed and left on time",
          durationSeconds: 240,
          intensity: 3,
        },
        {
          studentId: ada.id,
          authorPersonId: tina.id,
          occurredAt: day(0, 9, 0),
          antecedent: "Asked to read aloud in literature circle",
          behavior: "Read aloud (volunteered)",
          consequence: "Teacher praised effort; Ada smiled",
          durationSeconds: 120,
          intensity: 1,
        },
      ]);
      console.log("seed-classroom-data: +5 behavior observations for Ada");
    } else {
      console.log(
        `seed-classroom-data: observations already on file (${existingObs.length}); skipping.`,
      );
    }

    // --- progress report + per-goal entries ---
    const existingReports = await db
      .select()
      .from(progressReports)
      .where(eq(progressReports.iepVersionId, adaVersion.id));
    if (existingReports.length === 0) {
      const now = new Date();
      const windowStart = new Date(now);
      windowStart.setUTCDate(windowStart.getUTCDate() - 90);
      const windowEnd = new Date(now);
      windowEnd.setUTCDate(windowEnd.getUTCDate() - 2);
      const finalizedAt = new Date(now);
      finalizedAt.setUTCDate(finalizedAt.getUTCDate() - 1);
      const deliveredAt = new Date(now);
      deliveredAt.setUTCHours(8, 0, 0, 0);

      const [report] = await db
        .insert(progressReports)
        .values({
          iepVersionId: adaVersion.id,
          windowStart,
          windowEnd,
          status: "finalized",
          narrative:
            "Ada made steady progress on both reading-comprehension and math-fluency goals this nine-week window. She is on track to meet the reading goal by year-end. The math goal will need continued targeted instruction; we have begun adding daily fact-fluency practice and will continue through summer.",
          draftedByPersonId: casey.id,
          finalizedAt,
          finalizedByPersonId: casey.id,
          deliveredAt,
        })
        .returning();

      const adaGoals = await db
        .select()
        .from(goals)
        .where(eq(goals.iepVersionId, adaVersion.id));

      if (adaGoals.length > 0) {
        await db.insert(progressReportEntries).values(
          adaGoals.map((g) => ({
            progressReportId: report.id,
            goalId: g.id,
            status: "continued" as const,
            narrative:
              g.domain === "reading"
                ? "Ada identifies main idea in 65% of grade-level passages (target 80%). Strong upward trend."
                : "Ada solves multi-digit addition with regrouping in 60% of problems (target 85%). Slower progress — adding fact fluency.",
            decidedByPersonId: casey.id,
          })),
        );
      }
      console.log(
        `seed-classroom-data: +1 finalized progress report + ${adaGoals.length} per-goal entries`,
      );
    } else {
      console.log(
        `seed-classroom-data: progress reports already on file (${existingReports.length}); skipping.`,
      );
    }

    // --- one flagged goal (OBL-024 — interim revision trigger) ---
    // Lets /case-manager/flagged-goals render meaningfully on a fresh
    // db:reset; without this it sits empty even when goals exist.
    // Idempotent on already-flagged goals.
    const adaReadingGoal = (
      await db
        .select()
        .from(goals)
        .where(eq(goals.iepVersionId, adaVersion.id))
    ).find((g) => g.domain === "reading");
    if (adaReadingGoal && !adaReadingGoal.flaggedForRevisionAt) {
      const flaggedAt = new Date(Date.now() - 3 * 86_400_000);
      await db
        .update(goals)
        .set({
          flaggedForRevisionAt: flaggedAt,
          flagReason:
            "Ada plateaued at 65% on main-idea probes — current goal target may be too ambitious for the trimester remaining. Suggest revising target or adding decoding scaffolds.",
        })
        .where(eq(goals.id, adaReadingGoal.id));
      console.log(
        `seed-classroom-data: flagged Ada's reading goal for revision`,
      );
    } else if (adaReadingGoal?.flaggedForRevisionAt) {
      console.log(
        "seed-classroom-data: Ada's reading goal already flagged; skipping.",
      );
    }

    // --- records-access requests (OBL-047) ---
    // Two fixtures so /admin/records-requests has a meaningful queue
    // on a fresh db:reset: one 3-days overdue (urgency=red) and one
    // 5-days-left (urgency=amber). Both requested by Grant Guardian
    // against Ada. Idempotent on (student, requester, scope).
    const guardian = userRows.find(
      (u) => u.email === "seed-guardian@example.test",
    );
    if (guardian) {
      const existingForAda = await db
        .select()
        .from(recordsRequests)
        .where(eq(recordsRequests.studentId, ada.id));
      const haveOverdue = existingForAda.some(
        (r) =>
          (r.requestedRecords as { scope?: string }).scope === "full_record",
      );
      const haveDueSoon = existingForAda.some(
        (r) =>
          (r.requestedRecords as { scope?: string }).scope === "evaluations",
      );
      const day = 86_400_000;
      const now = new Date();
      const toInsert: (typeof recordsRequests.$inferInsert)[] = [];
      if (!haveOverdue) {
        toInsert.push({
          studentId: ada.id,
          requestingPartyPersonId: guardian.id,
          status: "producing",
          requestedAt: new Date(now.getTime() - 48 * day),
          requestedRecords: { scope: "full_record" },
          responseDueAt: new Date(now.getTime() - 3 * day),
        });
      }
      if (!haveDueSoon) {
        toInsert.push({
          studentId: ada.id,
          requestingPartyPersonId: guardian.id,
          status: "received",
          requestedAt: new Date(now.getTime() - 40 * day),
          requestedRecords: {
            scope: "evaluations",
            description: "Need before next ARD",
          },
          responseDueAt: new Date(now.getTime() + 5 * day),
        });
      }
      if (toInsert.length > 0) {
        await db.insert(recordsRequests).values(toInsert);
        console.log(
          `seed-classroom-data: +${toInsert.length} records request${toInsert.length === 1 ? "" : "s"} (Ada / Grant)`,
        );
      } else {
        console.log(
          "seed-classroom-data: records requests already on file; skipping.",
        );
      }
    }

    // One in-flight initial FIE evaluation for Ada in state
    // "report_drafted" — that's the state at which the REED becomes
    // capturable (specialist records §300.305 area decisions before
    // the report is finalized). Without this, /specialist/reed-queue
    // is empty and the harness can't drive the REED capture cascade.
    // Idempotent on (student, type, state).
    const existingEval = await db
      .select()
      .from(evaluations)
      .where(eq(evaluations.studentId, ada.id));
    const hasReportDrafted = existingEval.some(
      (e) =>
        e.evaluationType === "initial_fie" && e.state === "report_drafted",
    );
    if (!hasReportDrafted) {
      const dayMs = 24 * 60 * 60 * 1000;
      const now = Date.now();
      const isoDate = (daysFromNow: number): string =>
        new Date(now + daysFromNow * dayMs).toISOString().slice(0, 10);
      const reportDueIso = isoDate(45);
      const consentIso = isoDate(-30);
      // Deterministic UUID so the harness can navigate to
      // /specialist/evaluations/<this-id>/reed directly without
      // having to scrape the queue page first. Same pattern as
      // FIXTURE_STUDENT_IDS — v4-shaped (M=4 pos 13, N=8 pos 17).
      await db.insert(evaluations).values({
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        studentId: ada.id,
        evaluationType: "initial_fie",
        state: "report_drafted",
        consentReceivedAt: consentIso,
        reportDueAt: reportDueIso,
      });
      console.log(
        "seed-classroom-data: +1 initial FIE (report_drafted) for Ada (id=bbbb…)",
      );
    } else {
      console.log(
        "seed-classroom-data: initial FIE already in report_drafted; skipping.",
      );
    }

    console.log("seed-classroom-data: ok");
  } finally {
    await client.end({ timeout: 2 });
  }
}

main().catch((err) => {
  console.error("seed-classroom-data failed:", err);
  process.exit(1);
});
