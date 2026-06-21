import { studentCreateSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Admission of a new student row. Case-manager assignment and
// family-edge wiring are separate follow-up acts.

type StudentCreatedServices = Pick<Services, "db" | "audit" | "students">;

type StudentCreatedOutput = {
  id: string;
  givenName: string;
  familyName: string;
  dob: string | null;
  grade: string | null;
  schoolId: string | null;
};

export const studentCreatedMutation: MutationDefinition<
  typeof studentCreateSchema,
  StudentCreatedOutput,
  StudentCreatedServices
> = {
  name: "student.created",
  schema: studentCreateSchema,
  policy: ["administrator"],

  mutate: async (tx, services, input) => {
    try {
      const row = await services.students.createStudent(tx, {
        givenName: input.givenName,
        familyName: input.familyName,
        dob: input.dob,
        grade: input.grade,
        schoolId: input.schoolId,
      });
      return {
        id: row.id,
        givenName: row.givenName,
        familyName: row.familyName,
        dob: row.dob,
        grade: row.grade,
        schoolId: row.schoolId,
      };
    } catch (err) {
      // Translate Postgres error codes into user-actionable messages so
      // the UI can show a meaningful failure without leaking raw driver
      // text. performMutation catches and propagates the thrown message.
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
    },
  ],
};
