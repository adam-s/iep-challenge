import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import {
  computeIaesEndDate,
  computeManifestationDeadline,
} from "@iep/domain/discipline";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import {
  disciplineIncidents,
  iaesPlacements,
  manifestationDeterminations,
  restraintIncidents,
  students,
} from "../schema";

// Block 7 sample data — three students touched by discipline so the
// queue and log surfaces aren't empty when the user inspects them.
//
//   • Margaret Hamilton — 12 cumulative removal school days, MDR pending
//   • Grace Hopper      — IAES placement (weapons), active
//   • Ada Lovelace      — restraint event, parent notified, awaiting
//                         TEA-format documentation
//
// Idempotent: clears any existing discipline rows for those students
// before re-seeding so reruns don't pile up duplicates.

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function schoolYearFor(d: Date): string {
  const month = d.getUTCMonth();
  const startYear = month >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${startYear}-${startYear + 1}`;
}

async function main(): Promise<void> {
  const url =
    process.env.DATABASE_URL ??
    "postgres://postgres:postgres@localhost:5438/iep_app";
  const client = postgres(url);
  const db = drizzle(client);
  const registry = defaultCalendarRegistry();

  try {
    const studentRows = await db.select().from(students);
    const byName = new Map(
      studentRows.map((s) => [`${s.givenName} ${s.familyName}`, s] as const),
    );
    const margaret = byName.get("Margaret Hamilton");
    const grace = byName.get("Grace Hopper");
    const ada = byName.get("Ada Lovelace");

    if (!margaret || !grace || !ada) {
      console.log(
        "seed-discipline: persona students missing — run db:seed:personas first.",
      );
      return;
    }

    // Idempotency: clear prior discipline rows for these three.
    const ids = [margaret.id, grace.id, ada.id];
    for (const id of ids) {
      await db
        .delete(restraintIncidents)
        .where(eq(restraintIncidents.studentId, id));
      await db
        .delete(iaesPlacements)
        .where(eq(iaesPlacements.studentId, id));
      await db
        .delete(manifestationDeterminations)
        .where(eq(manifestationDeterminations.studentId, id));
      await db
        .delete(disciplineIncidents)
        .where(eq(disciplineIncidents.studentId, id));
    }

    const today = new Date();

    // ── Margaret: incident history that crossed the 10-school-day line.
    // Three prior incidents adding to 8 days; a fourth 4-day removal
    // pushes the cumulative total to 12. The fourth crosses, so it
    // spawns a pending MDR with deadline = +10 school days from the
    // placement-change decision.
    const margaretSy = schoolYearFor(today);
    const fourthAt = new Date(today);
    fourthAt.setDate(fourthAt.getDate() - 6);
    const fourthIso = isoDate(fourthAt);
    const earlierIsos = [
      isoDate(new Date(today.getTime() - 60 * 86_400_000)),
      isoDate(new Date(today.getTime() - 40 * 86_400_000)),
      isoDate(new Date(today.getTime() - 20 * 86_400_000)),
    ];
    const [, , , fourth] = await db
      .insert(disciplineIncidents)
      .values([
        {
          studentId: margaret.id,
          schoolYear: margaretSy,
          incidentDate: earlierIsos[0],
          durationSchoolDays: 2,
          reason: "behavioral_infraction",
          reasonDescription: "Verbal altercation during lunch.",
        },
        {
          studentId: margaret.id,
          schoolYear: margaretSy,
          incidentDate: earlierIsos[1],
          durationSchoolDays: 3,
          reason: "code_of_conduct_violation",
          reasonDescription: "Refusing redirection during transition.",
        },
        {
          studentId: margaret.id,
          schoolYear: margaretSy,
          incidentDate: earlierIsos[2],
          durationSchoolDays: 3,
          reason: "behavioral_infraction",
          reasonDescription: "Throwing materials in classroom.",
          similarBehaviorFlag: true,
        },
        {
          studentId: margaret.id,
          schoolYear: margaretSy,
          incidentDate: fourthIso,
          durationSchoolDays: 4,
          reason: "threat",
          reasonDescription:
            "Verbal threat toward staff during behavioral escalation.",
          similarBehaviorFlag: true,
          similarCircumstancesFlag: true,
        },
      ])
      .returning();

    const deadline = computeManifestationDeadline(fourthAt, registry);
    await db.insert(manifestationDeterminations).values({
      studentId: margaret.id,
      triggerIncidentId: fourth.id,
      placementChangeDecisionAt: fourthIso,
      deadlineAt: isoDate(deadline),
    });

    // ── Grace: IAES placement for weapons. Started a week ago; the
    // 45-school-day end is in the future.
    const graceStart = new Date(today);
    graceStart.setDate(graceStart.getDate() - 7);
    const graceEnd = computeIaesEndDate(graceStart, registry);
    await db.insert(iaesPlacements).values({
      studentId: grace.id,
      specialCircumstance: "weapons",
      startDate: isoDate(graceStart),
      endDate: isoDate(graceEnd),
    });

    // ── Ada: restraint event two days ago, parent notified same day,
    // documentation still pending. The queue row should flag a pending
    // documentation button.
    const adaOccurred = new Date(today.getTime() - 2 * 86_400_000);
    await db.insert(restraintIncidents).values({
      studentId: ada.id,
      occurredAt: adaOccurred,
      description:
        "Physical hold applied during behavioral escalation in the gymnasium; de-escalation attempted prior.",
      parentNotifiedAt: adaOccurred,
    });

    console.log("seed-discipline:");
    console.log(`  margaret incidents:    4 (12 days total)`);
    console.log(`  margaret pending MDR:  deadline ${isoDate(deadline)}`);
    console.log(`  grace IAES placement:  ${isoDate(graceStart)} → ${isoDate(graceEnd)}`);
    console.log(`  ada restraint:         ${adaOccurred.toISOString()}`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error("seed-discipline failed:", err);
  process.exit(1);
});
