import { pwnSendSchema } from "@iep/domain/forms";
import {
  type PwnDeliveryChannel,
  type PwnScope,
  type PwnSnapshot,
  type PwnStatus,
  type PwnTrigger,
} from "@iep/domain/pwn";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Send a drafted PWN through a chosen delivery channel.
//
// The OBL-014 state machine is the source of truth for "can this PWN
// move from drafted → delivered?" — the mutator re-runs `nextPwnStatus`
// at the action boundary so a hand-crafted POST can't bypass the
// page-render gate. markDelivered's SQL precondition (status='drafted')
// is the final TOCTOU defense.
//
// Auto-post (cycle-40, messaging Phase 2): on successful delivery we
// materialize the parent_cm_1to1 thread for the student and append one
// `origin = "system"` message carrying the pwn_delivered payload. The
// auto-post is best-effort — failures are logged but do not roll back
// the underlying PWN delivery. The state-machine transition is the
// floor; the inbox echo is a follow-up render of the same event.

type PwnSentServices = Pick<
  Services,
  "db" | "audit" | "pwns" | "rights" | "messages" | "machineDeps"
>;

type PwnSentOutput = {
  pwnId: string;
  studentId: string;
  beforeStatus: PwnStatus;
  afterStatus: PwnStatus;
  deliveryChannel: PwnDeliveryChannel;
  deliveredAt: Date;
  triggerEvent: PwnTrigger;
  triggerScope: PwnScope;
  // Populated when the parent_cm_1to1 auto-post landed inside the same
  // transaction. NULL on best-effort failure so the audit emit can
  // record that the inbox echo did not happen without blocking the
  // state transition.
  autoPostThreadId: string | null;
  autoPostMessageId: string | null;
};

export const pwnSentMutation: MutationDefinition<
  typeof pwnSendSchema,
  PwnSentOutput,
  PwnSentServices
> = {
  name: "pwn.sent",
  schema: pwnSendSchema,
  policy: ["administrator", "case_manager"],

  mutate: async (tx, services, input, persona): Promise<PwnSentOutput> => {
    const pwn = await services.pwns.get(tx, input.pwnId);
    if (!pwn) throw new Error("Notice not found");

    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, pwn.studentId)) {
        throw new Error("That student isn't on your caseload.");
      }
    }

    // Snapshot the row into the shape the machine reads; translation
    // metadata isn't surfaced on the row yet (post-MVP per ADR-0004).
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
        type: "send",
        intent: input.deliveryChannel,
        at: now.toISOString(),
      },
      services.machineDeps,
    );
    if (!decision.ok) throw new Error(decision.reason);

    const after = await services.pwns.markDelivered(tx, input.pwnId, {
      deliveredAt: now,
      deliveryChannel: input.deliveryChannel,
    });
    if (!after) {
      // SQL precondition guarantees the UPDATE only runs when status='drafted'.
      // If no row came back, another writer raced ahead — surface the
      // race outcome distinctly from a generic persistence error.
      throw new Error("notice was already sent — refresh to see the current status");
    }

    // Best-effort auto-post into the parent ↔ CM 1:1 thread. The
    // delivery transition above is the floor; if the inbox echo trips
    // (no GUARDIAN_OF / CASE_MANAGES edges resolvable, materialization
    // throws, …) we surface that to the log and continue. A later
    // cycle wires a deferred queue + retry; for Phase 2 the try/catch
    // is the documented contract per the task spec.
    let autoPostThreadId: string | null = null;
    let autoPostMessageId: string | null = null;
    try {
      const thread = await services.messages.ensureParentCmThread(tx, {
        studentId: pwn.studentId,
        actingPersonId: persona.personId,
      });
      autoPostThreadId = thread.id;
      const message = await services.messages.sendSystemMessage(tx, {
        threadId: thread.id,
        kind: "pwn_delivered",
        // parent_cm_1to1 is the family-facing thread; the stored body
        // uses family voice so a guardian opening the inbox before any
        // re-render sees the plain-language line instead of "PWN".
        audience: "family",
        payload: {
          kind: "pwn_delivered",
          pwnId: input.pwnId,
          trigger: pwn.triggerEvent,
          scope: pwn.triggerScope,
          deliveredAt: now.toISOString(),
        },
      });
      autoPostMessageId = message.id;
    } catch (err) {
      // Log + swallow. The state-machine row is committed by the
      // outer transaction; the auto-post will be reconciled by a
      // later sweep when one lands. The audit emit below records the
      // skip so an operator can grep for missing inbox echos.
      DEBUG("services.messages.auto-post", "pwn.sent auto-post failed", () => ({
        pwnId: input.pwnId,
        studentId: pwn.studentId,
        err: (err as Error).message,
      }));
    }

    return {
      pwnId: input.pwnId,
      studentId: pwn.studentId,
      beforeStatus: pwn.status as PwnStatus,
      afterStatus: after.status as PwnStatus,
      deliveryChannel: input.deliveryChannel,
      deliveredAt: now,
      triggerEvent: pwn.triggerEvent,
      triggerScope: pwn.triggerScope,
      autoPostThreadId,
      autoPostMessageId,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => {
    const rows: EmitAuditInput[] = [
      {
        actorPersonId: persona.personId,
        action: "pwn.sent",
        resourceKind: "evidence",
        resourceId: output.pwnId,
        // Top-level studentId — denormalized into audit_logs.student_id
        // so feed.listForPersona's SQL gate can include this row in a
        // single pass. Mirrored into metadata for read-paths that still
        // grep there.
        studentId: output.studentId,
        before: { status: output.beforeStatus },
        after: { status: output.afterStatus, deliveryChannel: output.deliveryChannel },
        metadata: {
          studentId: output.studentId,
          deliveryChannel: output.deliveryChannel,
          autoPostThreadId: output.autoPostThreadId,
          autoPostMessageId: output.autoPostMessageId,
        },
      },
    ];
    // Second audit row for the inbox echo when it landed. Keeping a
    // distinct `message.system_posted` verb (vs. folding into pwn.sent)
    // gives the audit ledger one row per material event — the FERPA
    // §99.32 access log can render this as "communication thread
    // updated" without splitting a multi-event row.
    if (output.autoPostMessageId && output.autoPostThreadId) {
      rows.push({
        actorPersonId: persona.personId,
        action: "message.system_posted",
        resourceKind: "communication_thread",
        resourceId: output.autoPostThreadId,
        studentId: output.studentId,
        after: {
          messageId: output.autoPostMessageId,
          kind: "pwn_delivered",
        },
        metadata: {
          studentId: output.studentId,
          pwnId: output.pwnId,
          triggerEvent: output.triggerEvent,
          triggerScope: output.triggerScope,
          deliveredAt: output.deliveredAt.toISOString(),
        },
      });
    }
    return rows;
  },
};
