/**
 * safeguardsFlowMachine — procedural safeguards delivery (34 CFR §300.504).
 *
 *   presented (initial)
 *     acknowledge → acknowledged (final)
 *
 * Parent-facing surface — only the named guardian fires `acknowledge`.
 * The plugin server action validates the actor matches the guardian.
 */
import { assign, setup } from "xstate";

export type SafeguardsFlowEvent = {
  type: "acknowledge";
  at: string;
  personId: string;
};

export interface SafeguardsFlowContext {
  readonly acknowledgedAt: string | undefined;
  readonly acknowledgedBy: string | undefined;
}

const scope = setup({
  types: {
    context: {} as SafeguardsFlowContext,
    events: {} as SafeguardsFlowEvent,
    input: {} as Partial<SafeguardsFlowContext>,
  },
  actions: {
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

export const safeguardsFlowMachine = scope.createMachine({
  id: "safeguardsFlow",
  context: ({ input }) => {
    const i = (input ?? {}) as Partial<SafeguardsFlowContext>;
    return {
      acknowledgedAt: i.acknowledgedAt,
      acknowledgedBy: i.acknowledgedBy,
    };
  },
  initial: "presented",
  states: {
    presented: {
      on: {
        acknowledge: { target: "acknowledged", actions: "recordAck" },
      },
    },
    acknowledged: { type: "final" },
  },
});
