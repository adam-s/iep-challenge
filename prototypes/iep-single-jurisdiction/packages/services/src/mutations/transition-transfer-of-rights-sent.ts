import { transitionSendTransferOfRightsSchema } from "@iep/domain/forms";
import type { EmitAuditInput, NewImplementationNotice } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Enforces OBL-018 — §300.520 transfer-of-rights notice fan-out. One
// notice per legal-party recipient; idempotent — already-sent
// recipients are skipped. Emits one audit row per newly-created
// notice.

const TRANSFER_OF_RIGHTS_REF = "transfer_of_rights_notice";

type TransitionTransferOfRightsServices = Pick<
  Services,
  "db" | "audit" | "notices" | "rights"
>;

type Sent = {
  noticeId: string;
  recipientPersonId: string;
  notice: unknown;
};

type TransitionTransferOfRightsOutput = {
  studentId: string;
  iepVersionId: string;
  sent: Sent[];
};

export const transitionTransferOfRightsSentMutation: MutationDefinition<
  typeof transitionSendTransferOfRightsSchema,
  TransitionTransferOfRightsOutput,
  TransitionTransferOfRightsServices
> = {
  name: "transition.transfer_of_rights_sent",
  schema: transitionSendTransferOfRightsSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    // Resolve legal-party recipients INSIDE the tx so a revoked edge
    // can't sneak between snapshot read and notice insert.
    const edges = await services.rights.loadActiveEdges(tx);
    const recipientIds = new Set<string>();
    for (const e of edges) {
      if (
        e.predicate === "GUARDIAN_OF" &&
        e.objectKind === "student" &&
        e.objectId === input.studentId &&
        e.subjectKind === "person"
      ) {
        recipientIds.add(e.subjectId);
      }
    }
    if (recipientIds.size === 0) {
      throw new Error(
        "No legal parties on file. Add a guardian or surrogate before sending the notice.",
      );
    }

    const existing = await services.notices.listForVersion(tx, input.iepVersionId);
    const alreadySent = new Set(
      existing
        .filter((n) => n.responsibilityRef === TRANSFER_OF_RIGHTS_REF)
        .map((n) => n.recipientPersonId),
    );

    const sent: Sent[] = [];
    for (const recipientPersonId of recipientIds) {
      if (alreadySent.has(recipientPersonId)) continue;
      const insert: NewImplementationNotice = {
        iepVersionId: input.iepVersionId,
        recipientPersonId,
        responsibilityRef: TRANSFER_OF_RIGHTS_REF,
        channel: "in_app",
        status: "pending",
      };
      const row = await services.notices.create(tx, insert);
      sent.push({ noticeId: row.id, recipientPersonId, notice: row });
    }
    if (sent.length === 0) {
      throw new Error(
        "Transfer-of-rights notice already sent to every legal party.",
      );
    }
    return {
      studentId: input.studentId,
      iepVersionId: input.iepVersionId,
      sent,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] =>
    output.sent.map((s) => ({
      actorPersonId: persona.personId,
      action: "transition.transfer_of_rights_sent",
      resourceKind: "student",
      resourceId: output.studentId,
      metadata: {
        iepVersionId: output.iepVersionId,
        noticeId: s.noticeId,
        recipientPersonId: s.recipientPersonId,
      },
      after: s.notice,
    })),
};
