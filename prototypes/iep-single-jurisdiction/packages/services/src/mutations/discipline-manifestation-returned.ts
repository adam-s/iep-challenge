import { disciplineReturnManifestationSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

type Need = Pick<Services, "db" | "audit" | "discipline" | "rights">;
type Out = {
  manifestationId: string;
  studentId: string;
  note: string;
  before: unknown;
  after: unknown;
};

export const disciplineManifestationReturnedMutation: MutationDefinition<
  typeof disciplineReturnManifestationSchema,
  Out,
  Need
> = {
  name: "discipline.manifestation_returned",
  schema: disciplineReturnManifestationSchema,
  policy: ["case_manager", "administrator"],
  mutate: async (tx, services, input, persona) => {
    const mdr = await services.discipline.getManifestation(tx, input.manifestationId);
    if (!mdr) throw new Error("manifestation not found");
    if (mdr.outcome !== "pending") throw new Error("manifestation already signed");
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, mdr.studentId)) {
        throw new Error("forbidden");
      }
    }

    const priorNotes = Array.isArray(
      (mdr.metadata as Record<string, unknown>)?.returnNotes,
    )
      ? ((mdr.metadata as Record<string, unknown>).returnNotes as Array<{
          note: string;
          actorPersonId: string;
          at: string;
        }>)
      : [];
    const at = new Date().toISOString();
    const nextMetadata = {
      ...(mdr.metadata as Record<string, unknown>),
      returnNotes: [
        ...priorNotes,
        { note: input.note, actorPersonId: persona.personId, at },
      ],
    };
    // Conditional — only writes when outcome is still pending.
    const after = await services.discipline.updatePendingManifestation(tx, mdr.id, {
      metadata: nextMetadata,
    });
    if (!after) throw new Error("manifestation was concurrently signed");

    return {
      manifestationId: mdr.id,
      studentId: mdr.studentId,
      note: input.note,
      before: mdr,
      after,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "discipline.manifestation_returned",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: { manifestationId: output.manifestationId, note: output.note },
      before: output.before,
      after: output.after,
    },
  ],
};
