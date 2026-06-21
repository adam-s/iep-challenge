import type { ReactNode } from "react";
import { definePlugin, isFamilyReader } from "@plugin/core";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import {
  documentApiRef,
  documentRendererExtensionPoint,
  documentTypeExtensionPoint,
  profileBody,
  type Document,
  type DocumentRendererDefinition,
  type DocumentTypeDefinition,
} from "@plugin/document";
import { snapshotStoreFor } from "@plugin/runtime";
import { workflowApiRef } from "@plugin/workflow";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { KeyValueField } from "@plugin/ui";
import {
  acknowledgeAction,
  bindPwnStore,
  objectAction,
  sendAction,
  updateBodyAction,
  voidAction,
} from "./actions.js";
import { PWN_MACHINE_ID, pwnFlowMachine } from "./pwnFlow.js";
import { PWN_BODY_KEYS, PWN_BODY_LABELS, type PwnBodyKey } from "./body.js";
import styles from "./PwnBody.module.css";

const PWN_TYPE: DocumentTypeDefinition = {
  id: "pwn",
  label: "Prior Written Notice",
  classification: "A_legal",
};

// Parent-facing paraphrase of the seven §300.503 elements. The canonical
// (staff) labels and the field keys come from ./body.ts — the one source
// of truth shared with the composer and the send-completeness gate.
const FAMILY_REGISTER: Record<PwnBodyKey, string> = {
  proposedAction: "What we're proposing",
  reasonForAction: "Why",
  evaluationSources: "What we looked at",
  proceduralSafeguards: "Your procedural rights",
  parentResources: "Who can help you understand this",
  alternativesConsidered: "Other options we considered",
  otherFactors: "Other relevant factors",
};

function labelsForPersona(personaKind?: string): Record<PwnBodyKey, string> {
  return isFamilyReader(personaKind) ? FAMILY_REGISTER : PWN_BODY_LABELS;
}

function PwnBody({
  document,
  personaKind,
}: {
  document: Document;
  personaKind?: string;
}): ReactNode {
  const body = profileBody<Record<string, string>>(document);
  const labels = labelsForPersona(personaKind);
  // Commit affordances (Send / Acknowledge / Object / Void) live on
  // the document page's Lifecycle card via PwnTransitions, where the
  // matter-workspace plugin computes canPerform for every event and
  // routes through the rights engine. The renderer body stays focused
  // on the seven §300.503 fields.
  return (
    <div className={styles.body}>
      {PWN_BODY_KEYS.map((key) => (
        <KeyValueField
          key={key}
          label={labels[key]}
          value={body[key] ?? "—"}
          prose
        />
      ))}
    </div>
  );
}

const PWN_RENDERER: DocumentRendererDefinition = {
  typeId: "pwn",
  renderBody: (document, ctx) => (
    <PwnBody
      document={document}
      {...(ctx.personaKind !== undefined ? { personaKind: ctx.personaKind } : {})}
    />
  ),
};

const pwnPlugin = definePlugin({
  id: "pwn",
  version: "0.0.0",
  consumes: [documentApiRef, workflowApiRef],
  contributes: {
    contributesTo: [documentTypeExtensionPoint, documentRendererExtensionPoint],
    stateMachines: { pwn: pwnFlowMachine },
    accessControl: {
      nodeKinds: [
        {
          id: "document",
          description: "A legal document (PWN, IEP, Consent, …)",
        },
      ],
      policies: [
        {
          id: "pwn.send",
          floor: true,
          requires: {
            all: [{ role: "case_manager" }, MATTER_ACCESS_POLICY],
          },
        },
        {
          // Same actor as send + void: the case manager (or admin)
          // owns the draft body before commitment. Family roles
          // intentionally excluded — parents respond via
          // acknowledge / object on a SENT PWN, not by editing it.
          id: "pwn.updateBody",
          floor: true,
          requires: {
            all: [
              { any: [{ role: "case_manager" }, { role: "administrator" }] },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
        {
          id: "pwn.acknowledge",
          floor: true,
          requires: {
            all: [{ role: "family" }, MATTER_ACCESS_POLICY],
          },
        },
        {
          id: "pwn.object",
          floor: true,
          // Same actor as acknowledge: the parent (or student at age of
          // majority) is the only one whose objection has legal weight
          // on a PWN they received.
          requires: {
            all: [
              { any: [{ role: "family" }, { role: "student" }] },
              MATTER_ACCESS_POLICY,
            ],
          },
        },
        {
          id: "pwn.void",
          floor: true,
          requires: {
            all: [{ role: "case_manager" }, MATTER_ACCESS_POLICY],
          },
        },
      ],
    },
    auditEmitters: [
      "pwn.sent",
      "pwn.acknowledged",
      "pwn.objected",
      "pwn.voided",
      "pwn.updated",
    ],
    serverActions: {
      send: sendAction,
      acknowledge: acknowledgeAction,
      object: objectAction,
      void: voidAction,
      updateBody: updateBodyAction,
    },
  },
  activate(ctx) {
    ctx.extensionPoints.contribute(documentTypeExtensionPoint, PWN_TYPE);
    ctx.extensionPoints.contribute(
      documentRendererExtensionPoint,
      PWN_RENDERER,
    );

    // Bind the substrate-backed snapshot store on globalThis (via
    // bindPwnStore) so action handlers can read it without
    // listing a self-referential ApiRef in deps (the host validator
    // refuses self-consume cycles).
    const db = ctx.db.client() as BetterSQLite3Database;
    bindPwnStore(snapshotStoreFor(db, PWN_MACHINE_ID));

    // Create a paired workflow row for every PWN document. Convention:
    // workflow.id === document.id. Idempotent — only inserts when the
    // workflow row is missing. defineFlow operates on workflow rows;
    // doc.state mirrors workflow.state via docs.advanceState() inside
    // each action handler.
    const docs = ctx.api.get(documentApiRef);
    const workflows = ctx.api.get(workflowApiRef);
    let pairedCreated = 0;
    let pairedSkipped = 0;
    for (const doc of docs.listAllDocuments()) {
      if (doc.type !== "pwn") continue;
      if (workflows.getWorkflow(doc.id) !== undefined) {
        pairedSkipped += 1;
        continue;
      }
      workflows.createWorkflow({
        id: doc.id,
        matterId: doc.matterId,
        type: "pwn",
        machineId: PWN_MACHINE_ID,
        state: doc.state,
        requiredRoles: [],
        metadata: {},
      });
      pairedCreated += 1;
    }

    ctx.logger.info(
      `pwn: contributed type + body renderer + 5 framework-gated actions + machine + snapshot store; paired workflows: +${String(pairedCreated)} created, ${String(pairedSkipped)} already present`,
    );
  },
});

export default pwnPlugin;
