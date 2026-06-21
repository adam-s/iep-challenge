import { studentCreateSchema } from "@iep/domain/forms";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Case-manager admission: creates the student row AND wires the
// CASE_MANAGES edge from the current persona to the new student in the
// same transaction — so the new student is immediately visible via
// deriveVisibility.
//
// Sibling of student-created (admin flow), which creates the bare row
// without an edge.

type StudentCaseManagedServices = Pick<
  Services,
  "db" | "audit" | "students" | "rights" | "messages"
>;

type StudentCaseManagedOutput = {
  id: string;
  givenName: string;
  familyName: string;
  dob: string | null;
  grade: string | null;
  schoolId: string | null;
};

export const studentCaseManagedMutation: MutationDefinition<
  typeof studentCreateSchema,
  StudentCaseManagedOutput,
  StudentCaseManagedServices
> = {
  name: "student.created",
  schema: studentCreateSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    try {
      const row = await services.students.createStudent(tx, {
        givenName: input.givenName,
        familyName: input.familyName,
        dob: input.dob,
        grade: input.grade,
        schoolId: input.schoolId,
      });
      await services.rights.insertEdge(tx, {
        predicate: "CASE_MANAGES",
        subjectKind: "person",
        subjectId: persona.personId,
        objectKind: "student",
        objectId: row.id,
      });

      // Best-effort reconcile of every open plan_team thread for this
      // student. New CASE_MANAGES is usually before the IEP exists
      // (no plan_team yet → no-op), but a CM reassignment on an
      // already-finalized IEP must refresh the materialized audience
      // so the new CM appears in the plan_team thread and the prior
      // CM is removed unless they hold another basis. Failures log
      // but never roll back the edge write — the projection is
      // recoverable from the live graph.
      try {
        const delta = await services.messages.reconcileAfterEdgeChange(tx, {
          studentId: row.id,
        });
        DEBUG(
          "services.messages.reconcile",
          "student.case_managed plan_team audience reconciled",
          () => ({
            studentId: row.id,
            caseManagerPersonId: persona.personId,
            ...delta,
          }),
        );
      } catch (err) {
        DEBUG(
          "services.messages.reconcile",
          "student.case_managed plan_team reconcile failed",
          () => ({
            studentId: row.id,
            caseManagerPersonId: persona.personId,
            err: (err as Error).message,
          }),
        );
      }

      return {
        id: row.id,
        givenName: row.givenName,
        familyName: row.familyName,
        dob: row.dob,
        grade: row.grade,
        schoolId: row.schoolId,
      };
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "23503") {
        throw new Error("The selected school no longer exists.");
      }
      if (code === "22008" || code === "22007") {
        throw new Error("Date of birth must be a valid calendar date (YYYY-MM-DD).");
      }
      throw err;
    }
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "student.created",
      resourceKind: "student",
      resourceId: output.id,
      after: output,
      metadata: { caseManagerPersonId: persona.personId },
    },
  ],
};
