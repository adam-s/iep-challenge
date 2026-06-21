// defineFlow — the harness primitive that owns the per-plugin
// advance() orchestration. Plugins declare a small `FlowDefinition`
// (machineId, workflowType, initialState, plus two pure functions
// `hydrate` and `mirror`) and get a `runner.advance(workflowId,
// event, ctx)` method that subsumes the 8-step dance every plugin
// repeated by hand:
//
//   1. workflows.getWorkflow(workflowId)        ← row check
//   2. assert row.type === def.workflowType     ← type check
//   3. seedInput = def.hydrate(row)             ← per-plugin
//   4. stateMachines.createOrRestore(...)
//        with `initialMachineState` fast-forward when row.state ≠ initial
//   5. fromState = currentStateOf(snapshot)
//   6. stateMachines.sendAndPersist(actor, event, ...)
//   7. patch = def.mirror(snapshot.context)     ← per-plugin
//   8. workflows.updateWorkflow(workflowId, { state, ...patch })
//
// The returned `FlowAdvanceResult` includes fromState/toState so
// callers can decide whether to throw on "no transition" or fire
// cross-plugin side effects (sig ceremony's signaturesComplete
// dispatch into iep-meeting is the load-bearing example).

import type { ResolvedDeps, ServerActionContext } from "@plugin/core";
import {
  currentStateOf,
  type SnapshotStoreBinding,
} from "@plugin/runtime";

import { workflowApiRef } from "./apiRefs.js";
import type {
  UpdateWorkflowInput,
  Workflow,
  WorkflowType,
} from "./types.js";

// Structural duplicate of xstate's `FlowEvent` — kept as a local
// type so @plugin/workflow doesn't have to declare xstate as a
// dependency. Plugins' machine event types satisfy this constraint
// by construction.
interface FlowEvent {
  readonly type: string;
}

// A flow's mirror back to the workflow row, split into:
//   - metadata: shallow-merged into row.metadata (caller-built object)
//   - columns: typed Workflow columns (scheduledAt, heldAt, etc.,
//     plus participants).
// The defineFlow runner adds `state: toState` automatically.
export interface FlowMirrorPatch {
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly columns?: Omit<UpdateWorkflowInput, "state" | "metadata">;
}

export interface FlowDefinition<TContext, TEvent extends FlowEvent> {
  // Qualified state-machine id, e.g. "consent.consentFlow".
  readonly machineId: string;
  // The WorkflowType(s) this flow operates on. Used to refuse advances
  // against wrong-type rows. Pass a single type for the common case;
  // pass an array when one machine is reused across multiple workflow
  // type labels (e.g. ardLifecycle drives `ard`, `annual_review`, AND
  // `transfer_in` rows — same state graph, different lifecycle labels).
  readonly workflowType: WorkflowType | readonly WorkflowType[];
  // The machine's initial state. When the workflow row's state equals
  // this, no `initialMachineState` fast-forward is needed.
  readonly initialState: string;
  // Pure: derive seed context from the workflow row. IMPORTANT: this is
  // applied as xstate `input` only when there is NO persisted snapshot yet
  // — i.e. the first advance of a fresh actor, or the fast-forward of a
  // seeded row. Once a snapshot exists, xstate restores context from the
  // SNAPSHOT and ignores this input (createOrRestore precedence #1). So
  // hydrate() seeds initial context; it does NOT re-read the row on every
  // advance. Don't rely on it to pick up out-of-band row edits made after
  // the first advance — mutate machine-relevant fields THROUGH the machine.
  readonly hydrate: (row: Workflow) => Partial<TContext>;
  // Pure: project the machine's context back to a workflow patch
  // after each advance. Called even if state didn't change (sig
  // ceremony depends on this — `sign` updates participants without
  // necessarily transitioning).
  readonly mirror: (context: TContext) => FlowMirrorPatch;
  // Reference to the event type for IDE/TS inference. Not used at runtime.
  readonly _eventType?: TEvent;
}

export interface FlowAdvanceResult<TContext> {
  readonly workflowId: string;
  readonly fromState: string;
  readonly toState: string;
  readonly context: TContext;
}

type FlowCtx = ServerActionContext<
  ResolvedDeps<{ readonly workflows: typeof workflowApiRef }>
>;

export interface FlowRunner<TContext, TEvent extends FlowEvent> {
  readonly advance: (
    workflowId: string,
    event: TEvent,
    ctx: FlowCtx,
  ) => Promise<FlowAdvanceResult<TContext>>;
}

export function defineFlow<TContext, TEvent extends FlowEvent>(
  def: FlowDefinition<TContext, TEvent>,
  binding: SnapshotStoreBinding,
): FlowRunner<TContext, TEvent> {
  return {
    async advance(workflowId, event, ctx) {
      const workflows = ctx.deps.workflows;
      const row = workflows.getWorkflow(workflowId);
      if (row === undefined) {
        throw new Error(
          `${def.machineId}: unknown workflow "${workflowId}"`,
        );
      }
      const acceptedTypes = Array.isArray(def.workflowType)
        ? (def.workflowType as readonly WorkflowType[])
        : [def.workflowType as WorkflowType];
      if (!acceptedTypes.includes(row.type)) {
        throw new Error(
          `${def.machineId}: workflow "${workflowId}" type="${row.type}", expected ${acceptedTypes.map((t) => `"${t}"`).join(" or ")}`,
        );
      }

      // Two stores hold machine state, by design — they are NOT
      // redundant:
      //   - the SnapshotStore (`state_machine_snapshots`) holds the
      //     xstate persisted snapshot and is the orchestration source
      //     of truth on restore (createOrRestore precedence #1).
      //   - the workflow ROW (`workflows.state` + columns + metadata)
      //     is the queryable projection used for lists/filters without
      //     rehydrating xstate, AND the fast-forward fallback for a
      //     seeded row that has no snapshot yet (precedence #2 below).
      // They agree by construction: every advance persists the snapshot
      // (sendAndPersist) and mirrors state+context back to the row.
      // (A freshly-seeded DB shows 0 snapshot rows until the first
      // advance — that is expected, not a dead store.)
      // seedInput is xstate `input`: used only when createOrRestore builds
      // a FRESH actor or fast-forwards a snapshot-less seeded row. If a
      // snapshot exists, the restored context wins and this is ignored.
      const seedInput = def.hydrate(row);
      const store = binding.get();
      const actor = await ctx.stateMachines.createOrRestore(
        def.machineId,
        workflowId,
        store,
        seedInput,
        row.state === def.initialState
          ? undefined
          : { initialMachineState: row.state },
      );
      // createOrRestore returns a STARTED actor. Always stop it once
      // we've read the post-advance snapshot — a started-but-unstopped
      // xstate actor retains its subscriptions (and any `after` timers /
      // invoked children a machine might add later). finally guarantees
      // teardown even if mirror()/updateWorkflow throws.
      try {
        const fromState = currentStateOf(actor.getSnapshot());

        await ctx.stateMachines.sendAndPersist(actor, event, workflowId, store);
        const snap = actor.getSnapshot();
        const toState = currentStateOf(snap);
        const context = snap.context as TContext;

        const patch = def.mirror(context);
        const update: UpdateWorkflowInput = {
          state: toState,
          ...(patch.metadata !== undefined
            ? { metadata: { ...row.metadata, ...patch.metadata } }
            : {}),
          ...(patch.columns ?? {}),
        };
        workflows.updateWorkflow(workflowId, update);

        return { workflowId, fromState, toState, context };
      } finally {
        actor.stop();
      }
    },
  };
}
