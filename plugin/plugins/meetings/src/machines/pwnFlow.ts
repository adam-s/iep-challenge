/**
 * pwnFlowMachine — Prior Written Notice flow (34 CFR §300.503).
 *
 *   draft (initial)
 *     save_fields → draft (self, updates fields)
 *     send [fieldsComplete] → sent
 *   sent
 *     acknowledge → acknowledged (final)
 *
 * Field completeness is parameterized via input.requiredFields — the
 * caller (from plugin-meetings-config's pwn-fields section) supplies
 * which fields must be set before send is allowed.
 */
import { assign, setup } from "xstate";

export type PwnFlowEvent =
  | {
      type: "save_fields";
      at: string;
      personId: string;
      fields: Record<string, unknown>;
    }
  | { type: "send"; at: string; personId: string }
  | { type: "acknowledge"; at: string; personId: string };

export interface PwnFlowContext {
  readonly fields: Record<string, unknown>;
  readonly requiredFields: readonly string[];
  readonly draftedAt: string | undefined;
  readonly sentAt: string | undefined;
  readonly acknowledgedAt: string | undefined;
  readonly acknowledgedBy: string | undefined;
}

const scope = setup({
  types: {
    context: {} as PwnFlowContext,
    events: {} as PwnFlowEvent,
    input: {} as Partial<PwnFlowContext>,
  },
  guards: {
    fieldsComplete: ({ context }) => {
      for (const f of context.requiredFields) {
        const v = context.fields[f];
        if (v === undefined || v === null || v === "") return false;
      }
      return true;
    },
  },
  actions: {
    saveFields: assign({
      fields: ({ context, event }) =>
        event.type === "save_fields" ? event.fields : context.fields,
      draftedAt: ({ context, event }) =>
        event.type === "save_fields"
          ? (context.draftedAt ?? event.at)
          : context.draftedAt,
    }),
    recordSent: assign({
      sentAt: ({ context, event }) =>
        event.type === "send" ? event.at : context.sentAt,
    }),
    recordAck: assign({
      acknowledgedAt: ({ context, event }) =>
        event.type === "acknowledge" ? event.at : context.acknowledgedAt,
      acknowledgedBy: ({ context, event }) =>
        event.type === "acknowledge"
          ? event.personId
          : context.acknowledgedBy,
    }),
  },
});

export const pwnFlowMachine = scope.createMachine({
  id: "pwnFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<PwnFlowContext>;
    return {
      fields: i.fields ?? {},
      requiredFields: i.requiredFields ?? [],
      draftedAt: i.draftedAt,
      sentAt: i.sentAt,
      acknowledgedAt: i.acknowledgedAt,
      acknowledgedBy: i.acknowledgedBy,
    };
  },
  initial: "draft",
  states: {
    draft: {
      on: {
        save_fields: { actions: "saveFields" },
        send: {
          target: "sent",
          guard: "fieldsComplete",
          actions: "recordSent",
        },
      },
    },
    sent: {
      on: {
        acknowledge: { target: "acknowledged", actions: "recordAck" },
      },
    },
    acknowledged: { type: "final" },
  },
});
