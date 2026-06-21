/**
 * Progress-report lifecycle state machine.
 *
 * Lifecycle: absent → draft → in_review → approved.  request_changes from
 * in_review sends the report back to draft.  approved is terminal in v2
 * (publish to parent portal lands in v3 alongside family-portal hardening).
 *
 * Source of truth for state is the audit_logs / domain_events stream — not
 * a column on a row.  Replaying the events for a given (iepVersionId) gives
 * the current state deterministically, and the machine's structure prevents
 * illegal transitions at compile time + at runtime.
 *
 * Implementation notes:
 *   - All context updates go through assign() so each transition produces
 *     a fresh context snapshot (idiomatic XState v5; required for snapshot
 *     equality, devtools fidelity, and tamper-evident replay).
 *   - replayProgressReport() drives the SAME machine — there's no parallel
 *     transition table to drift against.
 */

import { assign, createActor, setup } from "xstate";

export interface ProgressReportContext {
  iepVersionId: string;
  draftEventId?: string;
  createdBy?: string;
  reviewedBy?: string;
  approvedBy?: string;
  changeRequests: Array<{ at: string; reason: string; by: string }>;
}

export type ProgressReportEvent =
  | { type: "create_draft"; actorPersonId: string; draftEventId: string }
  | { type: "submit_for_review"; actorPersonId: string }
  | {
      type: "request_changes";
      actorPersonId: string;
      reason: string;
      at: string;
    }
  | { type: "approve"; actorPersonId: string };

export type ProgressReportState =
  | "absent"
  | "draft"
  | "in_review"
  | "approved";

export const progressReportMachine = setup({
  types: {
    context: {} as ProgressReportContext,
    events: {} as ProgressReportEvent,
    input: {} as Partial<ProgressReportContext> & { iepVersionId: string },
  },
}).createMachine({
  id: "progressReport",
  initial: "absent",
  context: ({ input }) => ({
    iepVersionId: input.iepVersionId,
    draftEventId: input.draftEventId,
    createdBy: input.createdBy,
    reviewedBy: input.reviewedBy,
    approvedBy: input.approvedBy,
    changeRequests: input.changeRequests ?? [],
  }),
  states: {
    /** No draft has been created for this IEP version yet. */
    absent: {
      on: {
        create_draft: {
          target: "draft",
          actions: assign({
            draftEventId: ({ event }) => event.draftEventId,
            createdBy: ({ event }) => event.actorPersonId,
          }),
        },
      },
    },
    draft: {
      on: {
        submit_for_review: {
          target: "in_review",
          actions: assign({
            reviewedBy: ({ event }) => event.actorPersonId,
          }),
        },
      },
    },
    in_review: {
      on: {
        request_changes: {
          target: "draft",
          actions: assign({
            changeRequests: ({ context, event }) => [
              ...context.changeRequests,
              { at: event.at, reason: event.reason, by: event.actorPersonId },
            ],
          }),
        },
        approve: {
          target: "approved",
          actions: assign({
            approvedBy: ({ event }) => event.actorPersonId,
          }),
        },
      },
    },
    approved: { type: "final" },
  },
});

/* ============================================================================
 * Replay
 * ----------------------------------------------------------------------------
 * Drives the SAME machine the actor uses. No parallel transition table — the
 * machine is the single source of truth for what's legal.
 * ========================================================================== */

export interface AuditReplayEvent {
  action: string;
  actorPersonId: string;
  at: string;
  metadata?: Record<string, unknown>;
}

export interface ReplayResult {
  state: ProgressReportState;
  context: ProgressReportContext;
  /** Audit events that did not fire any transition — useful forensic signal. */
  ignored: AuditReplayEvent[];
}

function buildMachineEvent(
  e: AuditReplayEvent,
): ProgressReportEvent | null {
  switch (e.action) {
    case "progress_report.draft.created":
      return {
        type: "create_draft",
        actorPersonId: e.actorPersonId,
        draftEventId: (e.metadata?.draftEventId as string | undefined) ?? "",
      };
    case "progress_report.submitted_for_review":
      return { type: "submit_for_review", actorPersonId: e.actorPersonId };
    case "progress_report.changes_requested":
      return {
        type: "request_changes",
        actorPersonId: e.actorPersonId,
        reason: (e.metadata?.reason as string | undefined) ?? "",
        at: e.at,
      };
    case "progress_report.approved":
      return { type: "approve", actorPersonId: e.actorPersonId };
    default:
      return null;
  }
}

export function replayProgressReport(args: {
  iepVersionId: string;
  events: AuditReplayEvent[];
}): ReplayResult {
  const actor = createActor(progressReportMachine, {
    input: { iepVersionId: args.iepVersionId, changeRequests: [] },
  });
  actor.start();
  const ignored: AuditReplayEvent[] = [];

  for (const e of args.events) {
    const machineEvent = buildMachineEvent(e);
    if (!machineEvent) {
      ignored.push(e);
      continue;
    }
    // The machine has no self-loop transitions; an unchanged state value
    // after send() means the event did not fire any transition.
    const beforeValue = actor.getSnapshot().value;
    actor.send(machineEvent);
    const afterValue = actor.getSnapshot().value;
    if (beforeValue === afterValue) {
      ignored.push(e);
    }
  }

  const snapshot = actor.getSnapshot();
  return {
    state: snapshot.value as ProgressReportState,
    context: snapshot.context,
    ignored,
  };
}
