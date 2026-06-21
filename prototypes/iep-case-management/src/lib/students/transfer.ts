/**
 * Inter-district transfer lifecycle (OBL-050, OBL-051).
 *
 *   • OBL-050 — pupil-record transmittal within 10 school days when the
 *     student leaves the LEA (34 CFR §300.323(g), 19 TAC §89.1050).
 *   • OBL-051 — comparable services pending the receiving-team ARD within
 *     30 days when the student arrives (34 CFR §300.323(e)/(f)).
 *
 * Six states, linear progression:
 *
 *   transfer_pending
 *      → records_requested
 *      → records_received
 *      → comparable_services_in_effect      (incoming only)
 *      → receiving_ard_held                 (incoming only)
 *      → closed
 *
 * Outgoing transfers move records_requested → records_received → closed.
 * Incoming transfers walk the full path.
 *
 * Pure functions. Same shape as evaluation.ts: a snapshot, a discriminated
 * event, a guard, a forward transition. No reverse transitions; corrections
 * are made by editing the audit trail.
 */

import {
  addCalendarDays,
  addSchoolDays,
  type DistrictCalendarRegistry,
} from "@/lib/deadlines/calendar";

export const TRANSFER_STATES = [
  "transfer_pending",
  "records_requested",
  "records_received",
  "comparable_services_in_effect",
  "receiving_ard_held",
  "closed",
] as const;
export type TransferStatus = (typeof TRANSFER_STATES)[number];

export type TransferDirection = "in" | "out";

export interface TransferSnapshot {
  direction: TransferDirection;
  status: TransferStatus;
  initiatedAt: string;
  initiatedByPersonId: string;
  partnerLea?: string;
  /** Outgoing — initiatedAt + 10 school days. */
  recordsTransmittalDeadlineAt?: string;
  recordsTransmittedAt?: string;
  recordsReceivedAt?: string;
  comparableServicesStartedAt?: string;
  /** Incoming — comparableServicesStartedAt + 30 calendar days. */
  receivingArdDeadlineAt?: string;
  receivingArdHeldAt?: string;
  closedAt?: string;
  notes?: string;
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

export type TransitionResult =
  | { ok: true; next: TransferSnapshot }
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
): TransitionResult {
  // Fresh transfer — only `initiate` or `intake` are legal.
  if (snapshot == null) {
    if (event.kind === "initiate") {
      return {
        ok: true,
        next: {
          direction: "out",
          status: "records_requested",
          initiatedAt: now.toISOString(),
          initiatedByPersonId: event.actorPersonId,
          partnerLea: event.partnerLea,
          recordsTransmittalDeadlineAt: computeRecordsDeadline(now, registry).toISOString(),
          notes: event.notes,
        },
      };
    }
    if (event.kind === "intake") {
      return {
        ok: true,
        next: {
          direction: "in",
          status: "records_requested",
          initiatedAt: now.toISOString(),
          initiatedByPersonId: event.actorPersonId,
          partnerLea: event.partnerLea,
          notes: event.notes,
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
      next: {
        ...snapshot,
        status: "closed",
        closedAt: now.toISOString(),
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
        next: {
          ...snapshot,
          status: "records_received",
          recordsTransmittedAt: now.toISOString(),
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
        next: {
          ...snapshot,
          status: "records_received",
          recordsReceivedAt: now.toISOString(),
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
        next: {
          ...snapshot,
          status: "comparable_services_in_effect",
          comparableServicesStartedAt: now.toISOString(),
          receivingArdDeadlineAt: computeReceivingArdDeadline(now).toISOString(),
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
        next: {
          ...snapshot,
          status: "receiving_ard_held",
          receivingArdHeldAt: now.toISOString(),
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

function appendNote(prior: string | undefined, addition: string | undefined): string | undefined {
  if (!addition) return prior;
  if (!prior) return addition;
  return `${prior}\n---\n${addition}`;
}

export function prettyStatus(s: TransferStatus): string {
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

/**
 * The next action a user can take, given the current snapshot. Used by the
 * wizard to surface a single state-aware affordance. Returns null when the
 * transfer is closed.
 */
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
  if (snapshot.status === "records_received") return "mark_comparable_services_started";
  if (snapshot.status === "comparable_services_in_effect") return "mark_receiving_ard_held";
  if (snapshot.status === "receiving_ard_held") return "close";
  return null;
}
