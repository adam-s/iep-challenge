/**
 * The greeter lifecycle — a deliberately tiny xstate machine that proves the
 * state-machine seam: a principal is `idle` until they GREET, then `greeted`
 * until they RESET. The `GREET` guard (only valid in `idle`) is the kind of
 * legal-floor transition guard the real domain machines (pwnFlow, ardFlow)
 * carry. Snapshots are persisted per-principal by the FlowStore.
 */
import { createMachine } from "xstate";
import { defineFlow } from "@keystone/state-machine";
import { GREETER_MACHINE_ID } from "@keystone/plugin-hello-common";

export const greeterMachine = defineFlow(
  createMachine({
    id: GREETER_MACHINE_ID,
    initial: "idle",
    states: {
      idle: { on: { GREET: { target: "greeted" } } },
      greeted: { on: { RESET: { target: "idle" } } },
    },
  }),
);
