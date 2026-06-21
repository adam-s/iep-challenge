import { disciplineCreateIncidentSchema } from "@iep/domain/forms";
import { defaultCalendarRegistry } from "@iep/domain/deadlines";
import {
  computeManifestationDeadline,
  crossesCumulativeThreshold,
} from "@iep/domain/discipline";
import type {
  EmitAuditInput,
  NewDisciplineIncident,
  NewManifestationDetermination,
} from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeStudent } from "./_shared/evaluation-rights";

// Short-term removal incident. May spawn a pending MDR when the
// cumulative threshold is crossed AND there isn't already one in flight.

type Need = Pick<Services, "db" | "audit" | "discipline" | "rights">;
type Out = {
  incidentId: string;
  studentId: string;
  schoolYear: string;
  durationSchoolDays: number;
  priorCumulative: number;
  incident: unknown;
  manifestation: {
    id: string;
    deadlineAt: string;
    row: unknown;
  } | null;
};

function schoolYearFor(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  const month = d.getUTCMonth();
  const startYear = month >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${startYear}-${startYear + 1}`;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const disciplineIncidentRecordedMutation: MutationDefinition<
  typeof disciplineCreateIncidentSchema,
  Out,
  Need
> = {
  name: "discipline.short_removal_recorded",
  schema: disciplineCreateIncidentSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    await assertCanSeeStudent(tx, services, persona, input.studentId);

    const sy = schoolYearFor(input.incidentDate);
    const registry = defaultCalendarRegistry();

    await services.discipline.acquireStudentLock(tx, input.studentId, sy);
    const priorTotal = await services.discipline.sumRemovalDaysForStudent(
      tx,
      input.studentId,
      sy,
    );

    const insert: NewDisciplineIncident = {
      studentId: input.studentId,
      schoolYear: sy,
      incidentDate: input.incidentDate,
      durationSchoolDays: input.durationSchoolDays,
      reason: input.reason,
      reasonDescription: input.reasonDescription ?? null,
      placementState: "removed_short_term",
      similarBehaviorFlag: input.similarBehaviorFlag ?? false,
      similarCircumstancesFlag: input.similarCircumstancesFlag ?? false,
      recordedByPersonId: persona.personId,
    };
    const incident = await services.discipline.createIncident(tx, insert);

    let manifestation: Out["manifestation"] = null;
    if (crossesCumulativeThreshold(priorTotal, input.durationSchoolDays)) {
      const existingPending = await services.discipline.listPendingManifestations(
        tx,
        [input.studentId],
      );
      if (existingPending.length === 0) {
        const decisionAt = new Date(`${input.incidentDate}T00:00:00Z`);
        const deadline = computeManifestationDeadline(decisionAt, registry);
        const mdrInsert: NewManifestationDetermination = {
          studentId: input.studentId,
          triggerIncidentId: incident.id,
          placementChangeDecisionAt: input.incidentDate,
          deadlineAt: isoDate(deadline),
        };
        const mdr = await services.discipline.createManifestation(tx, mdrInsert);
        manifestation = {
          id: mdr.id,
          deadlineAt: isoDate(deadline),
          row: mdr,
        };
      }
    }

    return {
      incidentId: incident.id,
      studentId: input.studentId,
      schoolYear: sy,
      durationSchoolDays: input.durationSchoolDays,
      priorCumulative: priorTotal,
      incident,
      manifestation,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => {
    const rows: EmitAuditInput[] = [
      {
        actorPersonId: persona.personId,
        action: "discipline.short_removal_recorded",
        resourceKind: "student",
        resourceId: output.studentId,
        metadata: {
          incidentId: output.incidentId,
          schoolYear: output.schoolYear,
          durationSchoolDays: output.durationSchoolDays,
          priorCumulative: output.priorCumulative,
        },
        after: output.incident,
      },
    ];
    if (output.manifestation) {
      rows.push({
        actorPersonId: persona.personId,
        action: "discipline.manifestation_triggered",
        resourceKind: "student",
        resourceId: output.studentId,
        metadata: {
          manifestationId: output.manifestation.id,
          triggerIncidentId: output.incidentId,
          deadlineAt: output.manifestation.deadlineAt,
        },
        after: output.manifestation.row,
      });
    }
    return rows;
  },
};
