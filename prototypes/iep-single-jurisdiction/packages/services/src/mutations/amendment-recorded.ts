import { amendmentCreateSchema } from "@iep/domain/forms";
import {
  fieldKindLabel,
  pwnScopeFor,
  validateAmendmentScope,
} from "@iep/domain/ard";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition, Result } from "../types";

// OBL-020 amendment-without-meeting. Server-side green/red-zone scope
// check, then a synthetic meeting row (subtype=amendment_without_meeting)
// finalized at creation so getCurrentOpenMeeting() never returns it.

type AmendmentRecordedServices = Pick<
  Services,
  "db" | "audit" | "ieps" | "rights"
>;

type AmendmentRecordedOutput = {
  meetingId: string;
  iepVersionId: string;
  studentId: string;
  fieldKind: string;
  pwnScope: string;
};

export const amendmentRecordedMutation: MutationDefinition<
  typeof amendmentCreateSchema,
  AmendmentRecordedOutput,
  AmendmentRecordedServices
> = {
  name: "ard.amendment_recorded",
  schema: amendmentCreateSchema,
  policy: ["case_manager", "administrator"],

  validate: (input): Result<void> => {
    const scope = validateAmendmentScope({
      iepVersionId: input.iepVersionId,
      fieldKind: input.fieldKind,
      description: input.description,
    });
    if (!scope.ok) {
      const reason = scope.blocked[0]?.reason ?? "Amendment scope check failed.";
      return { ok: false, error: reason };
    }
    return { ok: true, data: undefined };
  },

  mutate: async (tx, services, input, persona) => {
    const version = await services.ieps.getVersion(tx, input.iepVersionId);
    if (!version) throw new Error("IEP version not found.");
    const iep = await services.ieps.getIep(tx, version.iepId);
    if (!iep) throw new Error("IEP not found.");
    if (iep.studentId !== input.studentId) {
      throw new Error("Student does not match this IEP version.");
    }
    if (version.approvalState !== "effective") {
      throw new Error(
        `IEP version is ${version.approvalState} — only an effective version can be amended.`,
      );
    }
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, iep.studentId)) {
        throw new Error("That student isn't on your caseload.");
      }
    }

    const at = new Date();
    const meeting = await services.ieps.createMeeting(tx, {
      iepVersionId: version.id,
      subtype: "amendment_without_meeting",
      recorderNotes: input.description,
      recordedAt: at,
      finalizedAt: at,
    });
    return {
      meetingId: meeting.id,
      iepVersionId: version.id,
      studentId: iep.studentId,
      fieldKind: input.fieldKind,
      pwnScope: pwnScopeFor(input.fieldKind),
    };
  },

  audit: (output, input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "ard.amendment_recorded",
      resourceKind: "meeting",
      resourceId: output.meetingId,
      aggregateKind: "iep_version",
      aggregateId: output.iepVersionId,
      metadata: {
        studentId: output.studentId,
        iepVersionId: output.iepVersionId,
        fieldKind: input.fieldKind,
        fieldKindLabel: fieldKindLabel(input.fieldKind),
        pwnScope: output.pwnScope,
        source: "amendment-wizard",
      },
    },
  ],
};
