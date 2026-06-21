/**
 * @plugin/plugin-example — the first feature plugin.
 *
 * Proves the framework contract end-to-end:
 *   - Contributes a config section (gates) via the schema DSL
 *   - Exposes an ApiRef (gatesApiRef) other plugins can call
 *   - Owns an extension point (gateRenderersExtensionPoint) other
 *     plugins can contribute renderers to
 *   - Registers an implementation in activate() that reads merged
 *     config to satisfy GatesApi calls
 *
 * Phase 3.1 builds the schema section.
 * Phase 3.2 adds the ApiRef registration.
 * Phase 3.3 adds extension-point consumption.
 */
import {
  createRealtimeTopic,
  defineServerAction,
  definePlugin,
} from "@plugin/core";
import { NavItemBlueprint } from "@plugin/ui";
import { LockKeyhole } from "lucide-react";
import { createMachine } from "xstate";
import { Gates } from "./schema.js";
import { gatesApiRef, type GatesApi } from "./apiRefs.js";
import { gateRenderersExtensionPoint } from "./extensionPoints.js";
import { meetings } from "./tables.js";

export { meetings } from "./tables.js";
export type { Meeting, NewMeeting } from "./tables.js";

export { gatesApiRef, gateRenderersExtensionPoint };
export type { GatesApi };
export { Gate, Gates } from "./schema.js";
export type { Gate as GateType } from "./schema.js";
export type { GateRenderer } from "./extensionPoints.js";

interface RecordAckInput {
  readonly gateId: string;
  readonly note?: string;
}
interface RecordAckOutput {
  readonly gateId: string;
  readonly ackedBy: string;
  readonly ackedAt: string;
}

/**
 * Two-state machine for gate acknowledgement. Each gate's ack state
 * lives somewhere (a row, a session, an in-memory map); the host
 * provides the StateMachineHost ApiRef so callers can spawn an
 * actor against this spec by qualified name `example.gateAck`.
 */
/**
 * Realtime topic — emitted whenever a gate's severity changes so
 * other tabs / clients can refresh without polling.
 */
export interface GateChangedPayload {
  readonly gateId: string;
  readonly newSeverity: "block" | "warn" | "off";
  readonly at: string;
}
export const gateChangedTopic = createRealtimeTopic<GateChangedPayload>({
  name: "gateChanged",
});

const gateAckMachine = createMachine({
  id: "gateAck",
  initial: "unack",
  states: {
    unack: {
      on: { ACK: "acked" },
    },
    acked: {
      on: { RESET: "unack" },
    },
  },
});

const recordAck = defineServerAction<RecordAckInput, RecordAckOutput>({
  name: "recordAck",
  // H.1: example plugin is open — purely a contract-test surface.
  policy: { kind: "open", reason: "H.1 — example plugin is non-domain" },
  targetShape: {},
  validateInput(raw): RecordAckInput {
    if (typeof raw !== "object" || raw === null) {
      throw new Error("recordAck: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    if (typeof r.gateId !== "string" || r.gateId.length === 0) {
      throw new Error("recordAck: input.gateId must be a non-empty string");
    }
    const note =
      typeof r.note === "string" && r.note.length > 0 ? r.note : undefined;
    return note === undefined
      ? { gateId: r.gateId }
      : { gateId: r.gateId, note };
  },
  async handler(input, ctx) {
    const evt = ctx.auditor.createEvent({
      eventId: "example.gate.severity_changed",
      severityLevel: "medium",
      meta: { gateId: input.gateId, callerActor: ctx.actor },
    });
    const result = {
      gateId: input.gateId,
      ackedBy: ctx.actor,
      ackedAt: new Date().toISOString(),
    };
    await evt.success({ result });
    return result;
  },
});

export default definePlugin({
  id: "example",
  version: "1.0.0",
  contributes: {
    sections: {
      gates: Gates,
    },
    apiRefs: [gatesApiRef],
    extensionPoints: [gateRenderersExtensionPoint],
    serverActions: { recordAck },
    stateMachines: { gateAck: gateAckMachine },
    tables: { meetings },
    realtime: [gateChangedTopic],
    permissions: ["example.gates:edit"],
    auditEmitters: ["example.gate.severity_changed"],
    extensions: [
      NavItemBlueprint.create({
        name: "gates",
        href: "/admin/gates",
        label: "Gates",
        section: "Config",
        order: 10,
        icon: LockKeyhole,
      }),
    ],
  },
  activate(ctx) {
    // Read this plugin's section from the merged config.
    const merged = ctx.config.get<readonly { id: string; severity: "block" | "warn" | "off" }[]>("gates");
    const gates: ReadonlyArray<{ id: string; severity: "block" | "warn" | "off" }> = Array.isArray(merged) ? merged : [];

    // Register the GatesApi implementation other plugins consume.
    ctx.api.register(gatesApiRef, {
      eval(gateId): "block" | "warn" | "off" | null {
        const g = gates.find((gate) => gate.id === gateId);
        return g ? g.severity : null;
      },
      listIds() {
        return gates.map((g) => g.id);
      },
    });

    // Read renderer contributions other plugins registered against our
    // extensionPoint. (Empty array if nobody contributed.)
    const renderers = ctx.extensionPoints.consume(gateRenderersExtensionPoint);
    ctx.logger.info(`example: activated with ${String(gates.length)} gates and ${String(renderers.length)} renderers`);
  },
});
