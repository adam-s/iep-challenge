// Inter-district transfer lifecycle — 34 CFR §300.323(e)–(g) + 19 TAC
// §89.1050. Six forward states, direction-aware.
//
//   transfer_pending
//      → records_requested
//      → records_received
//      → comparable_services_in_effect      (incoming only)
//      → receiving_ard_held                 (incoming only)
//      → closed
//
// Outgoing transfers walk records_requested → records_received → closed.
// Incoming transfers walk the full path. The 10-school-day records
// transmittal clock anchors on initiate; the 30-calendar-day receiving-
// ARD clock anchors on comparable-services-started.
//
// Pure functions. Same shape as @iep/domain/evaluations: a snapshot, a
// discriminated event, a guard, a forward transition. No reverse
// transitions — corrections happen by editing the audit trail.

import {
  addCalendarDays,
  addSchoolDays,
  type DistrictCalendarRegistry,
} from "../deadlines/calendar";
import type { Machine, MachineDeps } from "../machine";

export const TRANSFER_STATES = [
  "transfer_pending",
  "records_requested",
  "records_received",
  "comparable_services_in_effect",
  "receiving_ard_held",
  "closed",
] as const;
export type TransferStatus = (typeof TRANSFER_STATES)[number];

export const TRANSFER_DIRECTIONS = ["in", "out"] as const;
export type TransferDirection = (typeof TRANSFER_DIRECTIONS)[number];

export interface TransferSnapshot {
  direction: TransferDirection;
  status: TransferStatus;
  initiatedAt: Date | string;
  initiatedByPersonId: string;
  partnerLea?: string | null;
  /** Outgoing — initiatedAt + 10 school days. */
  recordsTransmittalDeadlineAt?: Date | string | null;
  recordsTransmittedAt?: Date | string | null;
  recordsReceivedAt?: Date | string | null;
  comparableServicesStartedAt?: Date | string | null;
  /** Incoming — comparableServicesStartedAt + 30 calendar days. */
  receivingArdDeadlineAt?: Date | string | null;
  receivingArdHeldAt?: Date | string | null;
  closedAt?: Date | string | null;
  notes?: string | null;
}

export type TransferEvent =
  | {
      kind: "initiate";
      direction: "out";
      partnerLea: string;
      actorPersonId: string;
      notes?: string;
    }
  | {
      kind: "intake";
      direction: "in";
      partnerLea: string;
      actorPersonId: string;
      notes?: string;
    }
  | { kind: "mark_records_sent"; notes?: string }
  | { kind: "mark_records_received"; notes?: string }
  | { kind: "mark_comparable_services_started"; notes?: string }
  | { kind: "mark_receiving_ard_held"; notes?: string }
  | { kind: "close"; notes?: string };

export type TransferTransitionResult =
  | { ok: true; snapshot: TransferSnapshot }
  | { ok: false; reason: string };

export function computeRecordsDeadline(
  initiatedAt: Date,
  registry: DistrictCalendarRegistry,
): Date {
  return addSchoolDays(initiatedAt, 10, registry);
}

export function computeReceivingArdDeadline(
  comparableServicesStartedAt: Date,
): Date {
  return addCalendarDays(comparableServicesStartedAt, 30);
}

export function nextTransferState(
  snapshot: TransferSnapshot | null,
  event: TransferEvent,
  now: Date,
  registry: DistrictCalendarRegistry,
): TransferTransitionResult {
  // Fresh transfer — only `initiate` or `intake` are legal.
  if (snapshot == null) {
    if (event.kind === "initiate") {
      return {
        ok: true,
        snapshot: {
          direction: "out",
          status: "records_requested",
          initiatedAt: now,
          initiatedByPersonId: event.actorPersonId,
          partnerLea: event.partnerLea,
          recordsTransmittalDeadlineAt: computeRecordsDeadline(now, registry),
          notes: event.notes ?? null,
        },
      };
    }
    if (event.kind === "intake") {
      return {
        ok: true,
        snapshot: {
          direction: "in",
          status: "records_requested",
          initiatedAt: now,
          initiatedByPersonId: event.actorPersonId,
          partnerLea: event.partnerLea,
          notes: event.notes ?? null,
        },
      };
    }
    return {
      ok: false,
      reason: `No transfer in flight — only "initiate" or "intake" can start a new one.`,
    };
  }

  // In-flight transfer.
  if (snapshot.status === "closed") {
    return { ok: false, reason: "Transfer already closed." };
  }

  if (event.kind === "initiate" || event.kind === "intake") {
    return { ok: false, reason: "Transfer already in flight." };
  }

  if (event.kind === "close") {
    return {
      ok: true,
      snapshot: {
        ...snapshot,
        status: "closed",
        closedAt: now,
        notes: appendNote(snapshot.notes, event.notes),
      },
    };
  }

  // Direction-aware forward transitions.
  if (snapshot.direction === "out") {
    if (event.kind === "mark_records_sent") {
      if (snapshot.status !== "records_requested") {
        return {
          ok: false,
          reason: `Records can only be marked sent from "records_requested" — current state "${snapshot.status}".`,
        };
      }
      return {
        ok: true,
        snapshot: {
          ...snapshot,
          status: "records_received",
          recordsTransmittedAt: now,
          notes: appendNote(snapshot.notes, event.notes),
        },
      };
    }
    return {
      ok: false,
      reason: `"${event.kind}" doesn't apply to an outgoing transfer.`,
    };
  }

  // Incoming.
  switch (event.kind) {
    case "mark_records_received": {
      if (snapshot.status !== "records_requested") {
        return {
          ok: false,
          reason: `Records can only be marked received from "records_requested" — current state "${snapshot.status}".`,
        };
      }
      return {
        ok: true,
        snapshot: {
          ...snapshot,
          status: "records_received",
          recordsReceivedAt: now,
          notes: appendNote(snapshot.notes, event.notes),
        },
      };
    }
    case "mark_comparable_services_started": {
      if (snapshot.status !== "records_received") {
        return {
          ok: false,
          reason: `Comparable services start from "records_received" — current state "${snapshot.status}".`,
        };
      }
      return {
        ok: true,
        snapshot: {
          ...snapshot,
          status: "comparable_services_in_effect",
          comparableServicesStartedAt: now,
          receivingArdDeadlineAt: computeReceivingArdDeadline(now),
          notes: appendNote(snapshot.notes, event.notes),
        },
      };
    }
    case "mark_receiving_ard_held": {
      if (snapshot.status !== "comparable_services_in_effect") {
        return {
          ok: false,
          reason: `Receiving ARD is held from "comparable_services_in_effect" — current state "${snapshot.status}".`,
        };
      }
      return {
        ok: true,
        snapshot: {
          ...snapshot,
          status: "receiving_ard_held",
          receivingArdHeldAt: now,
          notes: appendNote(snapshot.notes, event.notes),
        },
      };
    }
    case "mark_records_sent": {
      return {
        ok: false,
        reason: `"mark_records_sent" doesn't apply to an incoming transfer.`,
      };
    }
  }
}

function appendNote(
  prior: string | null | undefined,
  addition: string | undefined,
): string | null {
  if (!addition) return prior ?? null;
  if (!prior) return addition;
  return `${prior}\n---\n${addition}`;
}

export function prettyTransferStatus(s: TransferStatus): string {
  switch (s) {
    case "transfer_pending":
      return "Pending";
    case "records_requested":
      return "Records requested";
    case "records_received":
      return "Records received";
    case "comparable_services_in_effect":
      return "Comparable services in effect";
    case "receiving_ard_held":
      return "Receiving ARD held";
    case "closed":
      return "Closed";
  }
}

export function suggestedNextEvent(
  snapshot: TransferSnapshot,
): TransferEvent["kind"] | null {
  if (snapshot.status === "closed") return null;
  if (snapshot.direction === "out") {
    if (snapshot.status === "records_requested") return "mark_records_sent";
    if (snapshot.status === "records_received") return "close";
    return null;
  }
  if (snapshot.status === "records_requested") return "mark_records_received";
  if (snapshot.status === "records_received")
    return "mark_comparable_services_started";
  if (snapshot.status === "comparable_services_in_effect")
    return "mark_receiving_ard_held";
  if (snapshot.status === "receiving_ard_held") return "close";
  return null;
}

export const TRANSFER_EVENT_LABEL: Record<TransferEvent["kind"], string> = {
  initiate: "Start transfer-out",
  intake: "Start transfer-in",
  mark_records_sent: "Mark records sent",
  mark_records_received: "Mark records received",
  mark_comparable_services_started: "Mark comparable services started",
  mark_receiving_ard_held: "Mark receiving ARD held",
  close: "Close transfer",
};

/* ============================================================================
 * Machine adapter — see packages/domain/src/machine.ts for the contract.
 *
 * Transfer accepts `null` as a "no in-flight transfer" snapshot, so the
 * unified `Snap` type widens to `TransferSnapshot | null`. The initiate
 * / intake events produce the first real snapshot.
 * ========================================================================== */

export const TRANSFER_STATE_LABEL: Record<TransferStatus, string> = {
  transfer_pending: "Pending",
  records_requested: "Records requested",
  records_received: "Records received",
  comparable_services_in_effect: "Comparable services in effect",
  receiving_ard_held: "Receiving ARD held",
  closed: "Closed",
};

export const transferMachine: Machine<
  TransferSnapshot | null,
  TransferEvent
> = {
  id: "transfer",
  label: "Inter-district transfer lifecycle",
  stateOrder: TRANSFER_STATES,
  stateLabel: TRANSFER_STATE_LABEL,
  next: (snapshot, event, deps: MachineDeps) =>
    nextTransferState(snapshot, event, deps.clock.now(), deps.registry),
  getState: (snap) => snap?.status ?? "transfer_pending",
};
