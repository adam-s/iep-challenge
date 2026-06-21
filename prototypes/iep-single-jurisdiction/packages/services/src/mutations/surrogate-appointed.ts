import { surrogateAppointSchema } from "@iep/domain/forms";
import type { SurrogateTrigger } from "@iep/domain/surrogate";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// §300.519 surrogate-parent appointment.
// Admin-only. Creates a users row, grants scoped guardian role, inserts
// a GUARDIAN_OF edge with partyType=surrogate_parent + trigger. Three
// writes share one tx; audit captures trigger + appointee.

type SurrogateAppointedServices = Pick<
  Services,
  "db" | "audit" | "students" | "surrogate" | "messages"
>;

type SurrogateAppointedOutput = {
  studentId: string;
  appointeeUserId: string;
  edgeId: string;
  trigger: SurrogateTrigger;
  effectiveDate: string;
};

function splitName(full: string): { givenName: string; familyName: string } {
  const parts = full.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return { givenName: parts[0], familyName: parts[0] };
  return {
    familyName: parts[parts.length - 1],
    givenName: parts.slice(0, -1).join(" "),
  };
}

function ensureEmail(provided: string | undefined, name: string): string {
  if (provided) return provided;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  const rand = crypto.randomUUID().slice(0, 8);
  return `${slug}.${Date.now()}.${rand}@surrogate.placeholder.local`;
}

export const surrogateAppointedMutation: MutationDefinition<
  typeof surrogateAppointSchema,
  SurrogateAppointedOutput,
  SurrogateAppointedServices
> = {
  name: "surrogate.appointed",
  schema: surrogateAppointSchema,
  policy: ["administrator"],

  mutate: async (tx, services, input, persona) => {
    const student = await services.students.getStudent(tx, input.studentId);
    if (!student) throw new Error("student not found");

    // Per-student advisory lock — serializes concurrent appoint calls so
    // the "already appointed?" check is race-free.
    await services.surrogate.acquireStudentLock(tx, input.studentId);
    const already = await services.surrogate.hasActive(tx, input.studentId);
    if (already) {
      throw new Error(
        "A surrogate is already appointed for this student. End the prior appointment before creating a new one.",
      );
    }

    const { givenName, familyName } = splitName(input.appointeeName);
    const email = ensureEmail(input.appointeeEmail, input.appointeeName);
    const effectiveDate =
      input.effectiveDate ?? new Date().toISOString().slice(0, 10);

    const result = await services.surrogate.appoint(tx, {
      studentId: input.studentId,
      appointeeUser: { email, givenName, familyName },
      trigger: input.trigger as SurrogateTrigger,
      effectiveDate,
      notes: input.notes,
      appointedByPersonId: persona.personId,
    });

    // Best-effort reconcile of every open plan_team thread for this
    // student. The new GUARDIAN_OF edge admits the surrogate to the
    // family side of any plan_team thread the student has — via the
    // `guardian_of` basis. The studentId fan-out walks every IEP
    // version the student has so a stranded historical thread still
    // gets refreshed. Failures log but never roll back the
    // appointment; the projection is recoverable from the live graph.
    try {
      const delta = await services.messages.reconcileAfterEdgeChange(tx, {
        studentId: input.studentId,
      });
      DEBUG(
        "services.messages.reconcile",
        "surrogate.appointed plan_team audience reconciled",
        () => ({
          studentId: input.studentId,
          appointeeUserId: result.user.id,
          edgeId: result.edgeId,
          ...delta,
        }),
      );
    } catch (err) {
      DEBUG(
        "services.messages.reconcile",
        "surrogate.appointed plan_team reconcile failed",
        () => ({
          studentId: input.studentId,
          appointeeUserId: result.user.id,
          edgeId: result.edgeId,
          err: (err as Error).message,
        }),
      );
    }

    return {
      studentId: input.studentId,
      appointeeUserId: result.user.id,
      edgeId: result.edgeId,
      trigger: input.trigger as SurrogateTrigger,
      effectiveDate,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "surrogate.appointed",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        appointeeUserId: output.appointeeUserId,
        edgeId: output.edgeId,
        trigger: output.trigger,
        effectiveDate: output.effectiveDate,
      },
      after: { user: output.appointeeUserId, edgeId: output.edgeId },
    },
  ],
};
