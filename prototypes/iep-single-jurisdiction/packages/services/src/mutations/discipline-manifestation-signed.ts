import { disciplineSignManifestationSchema } from "@iep/domain/forms";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Admin-only. Conditional UPDATE on outcome=pending so concurrent
// sign attempts serialize and only one wins.
//
// Auto-post (messaging Phase 4): on a successful sign we materialize
// the parent_cm_1to1 thread for the student and append one
// `origin = "system"` message carrying the manifestation_signed
// payload. Best-effort — failures log but do not roll back the
// underlying signature.

type Need = Pick<Services, "db" | "audit" | "discipline" | "messages">;
type Out = {
  manifestationId: string;
  studentId: string;
  outcome: "yes_manifestation" | "no_manifestation";
  fbaReviewNeeded: boolean;
  bipReviewNeeded: boolean;
  before: unknown;
  after: unknown;
  autoPostThreadId: string | null;
  autoPostMessageId: string | null;
};

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const disciplineManifestationSignedMutation: MutationDefinition<
  typeof disciplineSignManifestationSchema,
  Out,
  Need
> = {
  name: "discipline.manifestation_signed",
  schema: disciplineSignManifestationSchema,
  policy: ["administrator"],
  mutate: async (tx, services, input, persona) => {
    const before = await services.discipline.getManifestation(tx, input.manifestationId);
    if (!before) throw new Error("manifestation not found");
    if (before.outcome !== "pending") throw new Error(`already ${before.outcome}`);

    const after = await services.discipline.updatePendingManifestation(
      tx,
      input.manifestationId,
      {
        outcome: input.outcome,
        heldAt: isoDate(new Date()),
        rationale: input.rationale,
        fbaConducted: input.fbaConducted ?? false,
        bipReviewed: input.bipReviewed ?? false,
        signedByPersonId: persona.personId,
      },
    );
    if (!after) throw new Error("manifestation was concurrently signed");

    const fbaReviewNeeded =
      input.outcome === "yes_manifestation" && !input.fbaConducted;
    const bipReviewNeeded =
      input.outcome === "yes_manifestation" && !input.bipReviewed;

    // Best-effort auto-post into the parent ↔ CM 1:1 thread.
    let autoPostThreadId: string | null = null;
    let autoPostMessageId: string | null = null;
    try {
      const thread = await services.messages.ensureParentCmThread(tx, {
        studentId: before.studentId,
        actingPersonId: persona.personId,
      });
      autoPostThreadId = thread.id;
      const message = await services.messages.sendSystemMessage(tx, {
        threadId: thread.id,
        kind: "manifestation_signed",
        // parent_cm_1to1 thread → family voice persisted.
        audience: "family",
        payload: {
          kind: "manifestation_signed",
          incidentId: before.id,
          outcome: input.outcome,
          fbaPlanned: fbaReviewNeeded || bipReviewNeeded,
        },
      });
      autoPostMessageId = message.id;
    } catch (err) {
      DEBUG(
        "services.messages.auto-post",
        "discipline.manifestation_signed auto-post failed",
        () => ({
          manifestationId: before.id,
          studentId: before.studentId,
          err: (err as Error).message,
        }),
      );
    }

    return {
      manifestationId: before.id,
      studentId: before.studentId,
      outcome: input.outcome,
      // §300.530(f): yes_manifestation requires FBA + BIP review.
      fbaReviewNeeded,
      bipReviewNeeded,
      before,
      after,
      autoPostThreadId,
      autoPostMessageId,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => {
    const rows: EmitAuditInput[] = [
      {
        actorPersonId: persona.personId,
        action: "discipline.manifestation_signed",
        resourceKind: "student",
        resourceId: output.studentId,
        metadata: {
          manifestationId: output.manifestationId,
          outcome: output.outcome,
          fbaReviewNeeded: output.fbaReviewNeeded,
          bipReviewNeeded: output.bipReviewNeeded,
          autoPostThreadId: output.autoPostThreadId,
          autoPostMessageId: output.autoPostMessageId,
        },
        before: output.before,
        after: output.after,
      },
    ];
    if (output.autoPostMessageId && output.autoPostThreadId) {
      rows.push({
        actorPersonId: persona.personId,
        action: "message.system_posted",
        resourceKind: "communication_thread",
        resourceId: output.autoPostThreadId,
        after: {
          messageId: output.autoPostMessageId,
          kind: "manifestation_signed",
        },
        metadata: {
          studentId: output.studentId,
          manifestationId: output.manifestationId,
          outcome: output.outcome,
        },
      });
    }
    return rows;
  },
};
