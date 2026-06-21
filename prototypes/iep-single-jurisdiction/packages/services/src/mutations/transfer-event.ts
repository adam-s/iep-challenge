import { transferEventSchema } from "@iep/domain/forms";
import {
  type TransferEvent,
  type TransferSnapshot,
  type TransferStatus,
} from "@iep/domain/transfer";
import type { EmitAuditInput, NewStudentTransfer } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";

// Enforces OBL-050 (34 CFR §300.323(g) record transmittal on
// inter-district transfer) + OBL-051 (34 CFR §300.323(e),(f)
// comparable-services-in-effect → 30-calendar-day receiving-ARD
// deadline). One mutation handles all seven events via the
// discriminated form schema. Emits two audit rows on the
// records-sent-outbound case (lifecycle verb + §99.32(c) disclosure).

type TransferEventServices = Pick<
  Services,
  "db" | "audit" | "transfers" | "rights" | "machineDeps"
>;

type TransferEventOutput = {
  studentId: string;
  transferId: string;
  eventKind: string;
  before: unknown;
  after: unknown;
  fromStatus: string | null;
  toStatus: string;
  direction: string;
  partnerLea: string | null | undefined;
  isOutboundRecordsSent: boolean;
};

function snapshotFromRow(
  row: NonNullable<Awaited<ReturnType<TransferEventServices["transfers"]["getActiveForStudent"]>>>,
): TransferSnapshot {
  return {
    direction: row.direction,
    status: row.status,
    initiatedAt: row.initiatedAt,
    initiatedByPersonId: row.initiatedByPersonId ?? "",
    partnerLea: row.partnerLea ?? undefined,
    recordsTransmittalDeadlineAt: row.recordsTransmittalDeadlineAt,
    recordsTransmittedAt: row.recordsTransmittedAt,
    recordsReceivedAt: row.recordsReceivedAt,
    comparableServicesStartedAt: row.comparableServicesStartedAt,
    receivingArdDeadlineAt: row.receivingArdDeadlineAt,
    receivingArdHeldAt: row.receivingArdHeldAt,
    closedAt: row.closedAt,
    notes: row.notes,
  };
}

function isoDate(v: Date | string | null | undefined): string | null {
  if (!v) return null;
  if (typeof v === "string") return v.slice(0, 10);
  return v.toISOString().slice(0, 10);
}

function asDate(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  return v instanceof Date ? v : new Date(v);
}

export const transferEventMutation: MutationDefinition<
  typeof transferEventSchema,
  TransferEventOutput,
  TransferEventServices
> = {
  name: "transfer.event",
  schema: transferEventSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    if (persona.kind !== "administrator") {
      const edges = await services.rights.loadActiveEdges(tx);
      if (!services.rights.canSeeStudent(persona, edges, input.studentId)) {
        throw new Error("forbidden");
      }
    }

    await services.transfers.acquireStudentLock(tx, input.studentId);
    const existing = await services.transfers.getActiveForStudent(
      tx,
      input.studentId,
    );
    const snapshot = existing ? snapshotFromRow(existing) : null;

    const event: TransferEvent =
      input.action === "initiate"
        ? {
            kind: "initiate",
            direction: "out",
            partnerLea: input.partnerLea,
            actorPersonId: persona.personId,
            notes: input.notes,
          }
        : input.action === "intake"
          ? {
              kind: "intake",
              direction: "in",
              partnerLea: input.partnerLea,
              actorPersonId: persona.personId,
              notes: input.notes,
            }
          : ({ kind: input.action, notes: input.notes } as TransferEvent);

    const decision = services.transfers.machine.next(
      snapshot,
      event,
      services.machineDeps,
    );
    if (!decision.ok) throw new Error(decision.reason);
    if (decision.snapshot == null) {
      throw new Error("transfer machine returned a null snapshot");
    }
    const next = decision.snapshot;

    if (
      (event.kind === "initiate" || event.kind === "intake") &&
      existing
    ) {
      throw new Error("Transfer already in flight.");
    }

    if (!existing) {
      const insert: NewStudentTransfer = {
        studentId: input.studentId,
        direction: next.direction,
        status: next.status,
        partnerLea: next.partnerLea ?? null,
        initiatedAt: asDate(next.initiatedAt)!,
        initiatedByPersonId: persona.personId,
        recordsTransmittalDeadlineAt: isoDate(next.recordsTransmittalDeadlineAt),
        notes: next.notes ?? null,
      };
      const row = await services.transfers.create(tx, insert);
      return {
        studentId: input.studentId,
        transferId: row.id,
        eventKind: event.kind,
        before: null,
        after: row,
        fromStatus: null,
        toStatus: next.status,
        direction: next.direction,
        partnerLea: next.partnerLea,
        isOutboundRecordsSent: false,
      };
    }

    const patch: Partial<NewStudentTransfer> = {
      status: next.status,
      notes: next.notes ?? null,
    };
    if (next.recordsTransmittedAt)
      patch.recordsTransmittedAt = asDate(next.recordsTransmittedAt)!;
    if (next.recordsReceivedAt)
      patch.recordsReceivedAt = asDate(next.recordsReceivedAt)!;
    if (next.comparableServicesStartedAt)
      patch.comparableServicesStartedAt = asDate(next.comparableServicesStartedAt)!;
    if (next.receivingArdDeadlineAt)
      patch.receivingArdDeadlineAt = isoDate(next.receivingArdDeadlineAt);
    if (next.receivingArdHeldAt)
      patch.receivingArdHeldAt = asDate(next.receivingArdHeldAt)!;
    if (next.closedAt) patch.closedAt = asDate(next.closedAt)!;

    const updated = await services.transfers.transitionIfStatus(
      tx,
      existing.id,
      existing.status as TransferStatus,
      patch,
    );
    if (!updated) throw new Error("transfer was concurrently transitioned");

    const isOutboundRecordsSent =
      event.kind === "mark_records_sent" && existing.direction === "out";

    return {
      studentId: input.studentId,
      transferId: existing.id,
      eventKind: event.kind,
      before: existing,
      after: updated,
      fromStatus: existing.status,
      toStatus: next.status,
      direction: next.direction,
      partnerLea: existing.partnerLea ?? undefined,
      isOutboundRecordsSent,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => {
    const rows: EmitAuditInput[] = [];
    if (output.before === null) {
      // Fresh insert
      rows.push({
        actorPersonId: persona.personId,
        action: `transfer.${output.eventKind}`,
        resourceKind: "student",
        resourceId: output.studentId,
        metadata: {
          transferId: output.transferId,
          direction: output.direction,
          partnerLea: output.partnerLea,
        },
        after: output.after,
      });
    } else {
      rows.push({
        actorPersonId: persona.personId,
        action: `transfer.${output.eventKind}`,
        resourceKind: "student",
        resourceId: output.studentId,
        metadata: {
          transferId: output.transferId,
          from: output.fromStatus,
          to: output.toStatus,
        },
        before: output.before,
        after: output.after,
      });
    }
    // FERPA §99.32(c) recordable disclosure — outbound records sent to
    // receiving district.
    if (output.isOutboundRecordsSent) {
      rows.push({
        actorPersonId: persona.personId,
        action: "transfer.records_sent_to_receiving_district",
        resourceKind: "student",
        resourceId: output.studentId,
        metadata: {
          transferId: output.transferId,
          partnerLea: output.partnerLea,
        },
      });
    }
    return rows;
  },
};
