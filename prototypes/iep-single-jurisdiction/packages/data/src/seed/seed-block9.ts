import {
  nextAnnualReviewDate,
  nextReevaluationDate,
} from "@iep/domain/section504";
import { and, eq, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  ieps,
  roleAssignments,
  section504Plans,
  students,
  users,
} from "../schema";

// Block 9 sample data. Goals:
//   • §504 registry — one active plan against a §504-only seed student
//     (Lise Meitner — no IEP on file, so the §504/IDEA distinction is
//     visible in the registry).
//   • Autism supplement — Ada's IEP starts with the strategies considered
//     so the editor isn't empty on first open.
//   • VI supplement — Margaret's IEP starts with the four evaluations
//     recorded and braille set to required so the editor demonstrates
//     a partially-complete state.

function ensureLiseRow(): {
  id: string;
  givenName: string;
  familyName: string;
} {
  return {
    id: "00000000-0000-4000-8000-00000000b903",
    givenName: "Lise",
    familyName: "Meitner",
  };
}

async function main(): Promise<void> {
  const url =
    process.env.DATABASE_URL ??
    "postgres://postgres:postgres@localhost:5438/iep_app";
  const client = postgres(url, { max: 2 });
  const db = drizzle(client);
  try {
    const studentRows = await db.select().from(students);
    const byName = new Map(
      studentRows.map((s) => [`${s.givenName} ${s.familyName}`, s] as const),
    );
    const ada = byName.get("Ada Lovelace");
    const margaret = byName.get("Margaret Hamilton");
    if (!ada || !margaret) {
      console.log(
        "seed-block9: persona students missing — run db:seed:personas first.",
      );
      return;
    }

    // 1) Lise — §504-only student. Insert if missing.
    const lise = ensureLiseRow();
    const liseRows = await db
      .select()
      .from(students)
      .where(eq(students.id, lise.id));
    if (liseRows.length === 0) {
      await db.insert(students).values({
        id: lise.id,
        givenName: lise.givenName,
        familyName: lise.familyName,
        dob: "2014-11-07",
      });
    }

    // 2) One §504 plan for Lise. Idempotent: skip if she already has one.
    const existingPlan = await db
      .select({ id: section504Plans.id })
      .from(section504Plans)
      .where(eq(section504Plans.studentId, lise.id))
      .limit(1);

    if (existingPlan.length === 0) {
      // Pick the first administrator as coordinator + first two staff
      // as the committee. Falls back gracefully if the personas haven't
      // been seeded with admin/staff rows.
      const adminAssignments = await db
        .select()
        .from(roleAssignments)
        .where(
          and(
            eq(roleAssignments.role, "administrator"),
            isNull(roleAssignments.endAt),
          ),
        )
        .limit(1);
      const teacherAssignments = await db
        .select()
        .from(roleAssignments)
        .where(
          and(
            eq(roleAssignments.role, "teacher"),
            isNull(roleAssignments.endAt),
          ),
        )
        .limit(2);
      const coordinatorId = adminAssignments[0]?.personId ?? null;
      const committee = teacherAssignments.map((t) => ({
        personId: t.personId,
        role: "teacher",
      }));
      if (coordinatorId) {
        committee.push({ personId: coordinatorId, role: "504_coordinator" });
      }

      const effectiveAt = new Date();
      effectiveAt.setDate(effectiveAt.getDate() - 90);
      const effectiveIso = effectiveAt.toISOString().slice(0, 10);

      await db.insert(section504Plans).values({
        studentId: lise.id,
        handicapBasis:
          "Type-1 diabetes diagnosis substantially limiting the endocrine system.",
        majorLifeActivityLimited: "learning and self-care",
        accommodations: [
          {
            description:
              "Unrestricted access to water and the restroom; permission to test blood glucose during instruction.",
            setting: "all classes",
            frequency: "as needed",
          },
          {
            description:
              "Scheduled snack break before PE; nurse-supervised insulin administration at lunch.",
            setting: "PE + cafeteria",
            frequency: "daily",
          },
          {
            description:
              "Extended time on assessments interrupted by glucose excursions.",
            setting: "assessments",
            frequency: "as needed",
          },
        ],
        placementCommittee:
          committee.length >= 2
            ? committee
            : [
                { personId: lise.id, role: "placeholder" },
                { personId: lise.id, role: "placeholder" },
              ],
        effectiveAt: effectiveIso,
        nextAnnualReviewAt: nextAnnualReviewDate({ effectiveAt: effectiveIso }),
        nextReevaluationDueAt: nextReevaluationDate({
          effectiveAt: effectiveIso,
        }),
        ...(coordinatorId ? { coordinatorPersonId: coordinatorId } : {}),
      });
    }

    // 3) Autism supplement starter on Ada's IEP.
    const adaIep = await db
      .select()
      .from(ieps)
      .where(eq(ieps.studentId, ada.id))
      .limit(1);
    if (adaIep[0]) {
      const meta = (adaIep[0].metadata ?? {}) as Record<string, unknown>;
      if (!meta.autismSupplement) {
        const strategies: Record<
          string,
          { considered: boolean; included: boolean; rationaleIfNotIncluded?: string }
        > = {
          extended_educational_programming: { considered: true, included: true },
          daily_schedules_minimal_unstructured_time: {
            considered: true,
            included: true,
          },
          in_home_and_community_based_training: {
            considered: true,
            included: false,
            rationaleIfNotIncluded:
              "Family currently declines in-home services; addressed through parent training.",
          },
          positive_behavior_support_strategies: { considered: true, included: true },
          futures_planning: { considered: false, included: false },
          parent_family_training_and_support: { considered: true, included: true },
          staff_to_student_ratio: { considered: true, included: true },
          communication_interventions: { considered: true, included: true },
          social_skills_support_and_strategies: { considered: true, included: true },
          professional_educator_and_staff_support: { considered: true, included: true },
          teaching_strategies: { considered: false, included: false },
        };
        await db
          .update(ieps)
          .set({
            metadata: sql`coalesce(${ieps.metadata}, '{}'::jsonb) || ${JSON.stringify({
              autismSupplement: {
                strategies,
                recordedAt: new Date().toISOString(),
              },
            })}::jsonb`,
          })
          .where(eq(ieps.id, adaIep[0].id));
      }
    }

    // 4) VI supplement starter on Margaret's IEP.
    const margaretIep = await db
      .select()
      .from(ieps)
      .where(eq(ieps.studentId, margaret.id))
      .limit(1);
    if (margaretIep[0]) {
      const meta = (margaretIep[0].metadata ?? {}) as Record<string, unknown>;
      if (!meta.viSupplement) {
        const evaluationsCompleted = {
          ophthalmology_or_optometry_report: true,
          functional_vision_evaluation: true,
          learning_media_assessment: true,
          orientation_and_mobility_evaluation: false,
        };
        const eccAreasAddressed = {
          compensatory_access: true,
          social_interaction: false,
          recreation_leisure: false,
          use_of_assistive_technology: true,
          orientation_mobility: true,
          independent_living: false,
          career_education: false,
          sensory_efficiency: true,
          self_determination: false,
        };
        await db
          .update(ieps)
          .set({
            metadata: sql`coalesce(${ieps.metadata}, '{}'::jsonb) || ${JSON.stringify({
              viSupplement: {
                evaluationsCompleted,
                eccAreasAddressed,
                brailleStatus: "required",
                recordedAt: new Date().toISOString(),
              },
            })}::jsonb`,
          })
          .where(eq(ieps.id, margaretIep[0].id));
      }
    }

    console.log("seed-block9: ok");
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
