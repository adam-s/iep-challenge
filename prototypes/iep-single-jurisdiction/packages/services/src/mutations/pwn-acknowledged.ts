import {
  type PwnSnapshot,
  type PwnStatus,
} from "@iep/domain/pwn";
import { z } from "zod";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Parent-side PWN acknowledgement. validateAcknowledge runs server-side
// (only delivered+portal can ack); markPwnAcknowledged's SQL precondition
// is the final TOCTOU defense.
//
// Reason codes thrown for the action layer to map back to its envelope:
//   "not_found", "not_recipient", "guard:<reason>", "race"

export const pwnAcknowledgeSchema = z.object({
  pwnId: z.string().uuid(),
});

type PwnAcknowledgedServices = Pick<
  Services,
  "db" | "audit" | "pwns" | "rights" | "machineDeps"
>;

type PwnAcknowledgedOutput = {
  pwnId: string;
  studentId: string;
  beforeStatus: PwnStatus;
  afterStatus: PwnStatus;
  acknowledgedAt: Date;
};

export const pwnAcknowledgedMutation: MutationDefinition<
  typeof pwnAcknowledgeSchema,
  PwnAcknowledgedOutput,
  PwnAcknowledgedServices
> = {
  name: "pwn.acknowledged",
  schema: pwnAcknowledgeSchema,
  policy: ["guardian", "administrator"],

  mutate: async (tx, services, input, persona) => {
    const pwn = await services.pwns.get(tx, input.pwnId);
    if (!pwn) throw new Error("not_found");

    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, pwn.studentId)) {
        throw new Error("not_recipient");
      }
    }

    const snapshot: PwnSnapshot = {
      status: pwn.status as PwnStatus,
      triggerEvent: pwn.triggerEvent,
      triggerScope: pwn.triggerScope,
      parentLanguage: pwn.parentLanguage,
      actionDescription: pwn.actionDescription ?? "",
      rationale: pwn.rationale ?? "",
      evaluationBasis: pwn.evaluationBasis,
      proceduralSafeguardsStatement: pwn.proceduralSafeguardsStatement ?? "",
      parentAssistanceSources: pwn.parentAssistanceSources ?? "",
      optionsConsidered: pwn.optionsConsidered,
      otherRelevantFactors: pwn.otherRelevantFactors ?? "",
      deliveredAt: pwn.deliveredAt ? pwn.deliveredAt.toISOString() : null,
      deliveryChannel: pwn.deliveryChannel,
      acknowledgedAt: pwn.acknowledgedAt ? pwn.acknowledgedAt.toISOString() : null,
      translatedAt: pwn.translatedAt ? pwn.translatedAt.toISOString() : null,
    };

    const now = new Date();
    const decision = services.pwns.machine.next(
      snapshot,
      {
        type: "acknowledge",
        at: now.toISOString(),
      },
      services.machineDeps,
    );
    if (!decision.ok) throw new Error(`guard:${decision.reason}`);

    const after = await services.pwns.markAcknowledged(tx, input.pwnId, {
      acknowledgedAt: now,
    });
    if (!after) throw new Error("race");

    return {
      pwnId: input.pwnId,
      studentId: pwn.studentId,
      beforeStatus: pwn.status as PwnStatus,
      afterStatus: after.status as PwnStatus,
      acknowledgedAt: after.acknowledgedAt as Date,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    {
      actorPersonId: persona.personId,
      action: "pwn.acknowledged",
      resourceKind: "evidence",
      resourceId: output.pwnId,
      before: { status: output.beforeStatus },
      after: {
        status: output.afterStatus,
        acknowledgedAt: output.acknowledgedAt,
      },
      metadata: { studentId: output.studentId },
    },
  ],
};
