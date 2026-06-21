import { initialArdSnapshot } from "@iep/domain/machines";
import type { Database } from "../client";
import { auditLogs } from "../schema/audit";
import { ieps, iepVersions, meetings } from "../schema/iep";
import { students } from "../schema/student";
import { SCENARIOS, type Scenario, scenarioId } from "./scenarios";

// Seed the twelve ARD scenarios into the existing tables. One synthetic
// student / IEP / IEP-version / meeting per scenario, plus one audit_log
// row per step. Deterministic ids derived from the slug make the seed
// idempotent — re-running is a no-op via onConflictDoNothing on the
// primary key, and the /scenarios runner can look up any seeded row
// without persisting a slug column.
//
// Lifted from prototypes/iep-ard-lifecycle/src/db/seed.ts (`seedScenario`).
// The prototype carried metadata + tenant on the meetings row; this
// monorepo's schema has neither, so the scenario→meeting join is by
// deterministic id instead of a metadata->>'scenarioSlug' lookup.

export interface SeedScenariosOptions {
  /** Optional school the synthetic students attach to. */
  schoolId?: string | null;
  /** Actor user id used for every audit event. Falls back to null if absent. */
  actorUserId: string | null;
}

export async function seedScenarios(
  db: Database,
  options: SeedScenariosOptions,
): Promise<{ seeded: number }> {
  const { schoolId, actorUserId } = options;
  let inserted = 0;

  for (const scenario of SCENARIOS) {
    const studentIdValue = scenarioId(scenario.slug, "student");
    const iepIdValue = scenarioId(scenario.slug, "iep");
    const iepVersionIdValue = scenarioId(scenario.slug, "iep_version");
    const meetingIdValue = scenarioId(scenario.slug, "meeting");

    const studentResult = await db
      .insert(students)
      .values({
        id: studentIdValue,
        givenName: "Scenario",
        familyName: scenario.title,
        schoolId: schoolId ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: students.id });
    if (studentResult.length === 0) continue; // already seeded — skip the rest

    await db
      .insert(ieps)
      .values({ id: iepIdValue, studentId: studentIdValue })
      .onConflictDoNothing();

    // Bootstrap snapshot only — the /scenarios reader rehydrates by
    // calling replayARDLifecycle with scenario.initialContext (which
    // carries activePhysicalDanger / expellableOffense flags). The
    // persisted snapshot is never consulted on the runner path.
    const initialSnapshot = initialArdSnapshot({
      meetingId: meetingIdValue,
      subtype: scenario.subtype,
      requiredRoles: scenario.initialContext.requiredRoles,
      participants: scenario.initialContext.participants,
    });

    await db
      .insert(iepVersions)
      .values({
        id: iepVersionIdValue,
        iepId: iepIdValue,
        versionNumber: 1,
        approvalState: "draft",
        currentSnapshot: initialSnapshot as never,
      })
      .onConflictDoNothing();

    await db
      .insert(meetings)
      .values({
        id: meetingIdValue,
        iepVersionId: iepVersionIdValue,
        subtype: scenario.subtype,
        participants: scenario.initialContext.participants as never,
        specialFactorsConsidered: {} as never,
      })
      .onConflictDoNothing();

    // One audit row per scenario step. Replay reads these in
    // occurredAt order and feeds them through replayARDLifecycle().
    const stepRows = scenario.steps.map((step) => ({
      actorPersonId: actorUserId,
      action: step.event.action,
      resourceKind: "meeting" as const,
      resourceId: meetingIdValue,
      occurredAt: new Date(step.event.at),
      metadata: {
        ...(step.event.metadata ?? {}),
        scenarioSlug: scenario.slug,
        stepTitle: step.title,
        stepNote: step.note,
        scenarioActorPlaceholder: step.event.actorPersonId,
      } as Record<string, unknown>,
    }));
    if (stepRows.length > 0) {
      await db.insert(auditLogs).values(stepRows);
    }

    inserted += 1;
  }

  return { seeded: inserted };
}

/** Re-export for callers that want the slug→uuid mapping. */
export { scenarioId };
export type { Scenario };
