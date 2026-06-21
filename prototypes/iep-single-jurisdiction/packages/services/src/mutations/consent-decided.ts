import { consentTypeLabel } from "@iep/domain/consent";
import { consentDecisionSchema } from "@iep/domain/forms";
import { DEBUG } from "@iep/domain";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Enforces OBL-048 — 34 CFR §300.300(b)(4) consent revocation
// (and the broader consent-decision regime). Parent records consent
// decision: granted, denied, or revoked. Idempotent on already-decided
// rows (mutator throws "already_decided" so the action can map to the
// typed reason envelope). Thrown reason codes:
//   "not_found"             — consent row missing
//   "not_consenting_party"  — caller is not row.consentingPartyPersonId
//   "already_decided"       — row.status !== "requested"
//
// Auto-post (messaging Phase 4): on a successful decision we
// materialize the parent_cm_1to1 thread for the student and append one
// `origin = "system"` message carrying the consent_received /
// consent_refused payload. Same best-effort contract as pwn.sent —
// failures log but do not roll back the underlying decision.

type Need = Pick<Services, "db" | "audit" | "consents" | "messages">;
type Out = {
  consentId: string;
  studentId: string;
  decision: "received" | "refused";
  beforeStatus: string;
  afterStatus: string;
  effectiveAt: Date | null | undefined;
  consentType: string;
  autoPostThreadId: string | null;
  autoPostMessageId: string | null;
};

export const consentDecidedMutation: MutationDefinition<
  typeof consentDecisionSchema,
  Out,
  Need
> = {
  name: "consent.decided",
  schema: consentDecisionSchema,
  policy: [],
  mutate: async (tx, services, input, persona) => {
    const row = await services.consents.get(tx, input.consentId);
    if (!row) throw new Error("not_found");
    if (row.consentingPartyPersonId !== persona.personId) {
      throw new Error("not_consenting_party");
    }
    if (row.status !== "requested") throw new Error("already_decided");

    const updated = await services.consents.recordDecision(tx, row.id, input.decision);
    if (!updated) throw new Error("already_decided");

    const typeLabel = consentTypeLabel(row.consentType);

    let autoPostThreadId: string | null = null;
    let autoPostMessageId: string | null = null;
    try {
      const thread = await services.messages.ensureParentCmThread(tx, {
        studentId: row.studentId,
        actingPersonId: persona.personId,
      });
      autoPostThreadId = thread.id;
      // Split the branches so the SystemMessagePayload discriminated
      // union narrows correctly — TS can't infer that the outer `kind`
      // variable aligns with the payload's `kind` literal.
      const message =
        input.decision === "received"
          ? await services.messages.sendSystemMessage(tx, {
              threadId: thread.id,
              kind: "consent_received",
              // parent_cm_1to1 thread → family voice persisted.
              audience: "family",
              payload: {
                kind: "consent_received",
                consentRecordId: row.id,
                consentTypeLabel: typeLabel,
              },
            })
          : await services.messages.sendSystemMessage(tx, {
              threadId: thread.id,
              kind: "consent_refused",
              audience: "family",
              payload: {
                kind: "consent_refused",
                consentRecordId: row.id,
                consentTypeLabel: typeLabel,
              },
            });
      autoPostMessageId = message.id;
    } catch (err) {
      DEBUG("services.messages.auto-post", "consent.decided auto-post failed", () => ({
        consentId: row.id,
        studentId: row.studentId,
        decision: input.decision,
        err: (err as Error).message,
      }));
    }

    return {
      consentId: row.id,
      studentId: row.studentId,
      decision: input.decision,
      beforeStatus: row.status,
      afterStatus: updated.status,
      effectiveAt: updated.effectiveAt,
      consentType: row.consentType,
      autoPostThreadId,
      autoPostMessageId,
    };
  },
  audit: (output, _input, persona): EmitAuditInput[] => {
    const rows: EmitAuditInput[] = [
      {
        actorPersonId: persona.personId,
        action: output.decision === "received" ? "consent.received" : "consent.refused",
        resourceKind: "person",
        resourceId: output.studentId,
        aggregateKind: "person",
        aggregateId: output.studentId,
        // Top-level studentId — denormalized into audit_logs.student_id
        // so feed.listForPersona's SQL gate can include this row in a
        // single pass without a metadata fan-out.
        studentId: output.studentId,
        before: { status: output.beforeStatus },
        after: { status: output.afterStatus, effectiveAt: output.effectiveAt },
        metadata: {
          consentId: output.consentId,
          consentType: output.consentType,
          autoPostThreadId: output.autoPostThreadId,
          autoPostMessageId: output.autoPostMessageId,
        },
      },
    ];
    if (output.autoPostMessageId && output.autoPostThreadId) {
      rows.push({
        actorPersonId: persona.personId,
        action: "message.system_posted",
        resourceKind: "communication_thread",
        resourceId: output.autoPostThreadId,
        studentId: output.studentId,
        after: {
          messageId: output.autoPostMessageId,
          kind: output.decision === "received" ? "consent_received" : "consent_refused",
        },
        metadata: {
          studentId: output.studentId,
          consentId: output.consentId,
          consentType: output.consentType,
        },
      });
    }
    return rows;
  },
};
