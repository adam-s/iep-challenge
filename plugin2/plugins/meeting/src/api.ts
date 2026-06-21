// MeetingApi — substrate over the meetings table.
//
// Read paths: getMeeting, listMeetingsForMatter,
// listMeetingsForWorkflow. Write paths: createMeeting (fired by
// meeting-notice.send to materialize the Meeting Event when a
// notice goes out) + updateMeeting (patches lifecycle timestamps).
// convene/recess/adjourn/recordAttendance compose against
// updateMeeting in a follow-up slice.

import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { meetings as meetingsTable } from "./schema.js";
import type {
  CreateMeetingInput,
  Meeting,
  MeetingAttendance,
} from "./types.js";

function nowIso(): string {
  return new Date().toISOString();
}

function rowToMeeting(
  row: typeof meetingsTable.$inferSelect,
): Meeting {
  const attendees = (() => {
    const v = row.attendees;
    if (v === null || v === undefined) return [];
    if (Array.isArray(v)) return v as readonly MeetingAttendance[];
    if (typeof v === "string") {
      try {
        const parsed = JSON.parse(v);
        return Array.isArray(parsed)
          ? (parsed as readonly MeetingAttendance[])
          : [];
      } catch {
        return [];
      }
    }
    return [];
  })();
  return {
    id: row.id,
    matterId: row.matterId,
    workflowId: row.workflowId,
    iepDocId: row.iepDocId,
    iepDocVersionN: row.iepDocVersionN,
    scheduledAt: row.scheduledAt,
    location: row.location,
    convenedAt: row.convenedAt,
    recessStartedAt: row.recessStartedAt,
    adjournedAt: row.adjournedAt,
    attendees,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class MeetingApi {
  readonly #db: BetterSQLite3Database;

  constructor(db: BetterSQLite3Database) {
    this.#db = db;
  }

  createMeeting(input: CreateMeetingInput): Meeting {
    const now = nowIso();
    const row = {
      id: input.id,
      matterId: input.matterId,
      workflowId: input.workflowId,
      iepDocId: input.iepDocId,
      iepDocVersionN: null,
      scheduledAt: input.scheduledAt,
      location: input.location,
      convenedAt: null,
      recessStartedAt: null,
      adjournedAt: null,
      attendees: input.attendees ?? [],
      createdAt: now,
      updatedAt: now,
    };
    this.#db.insert(meetingsTable).values(row).run();
    return rowToMeeting(row as typeof meetingsTable.$inferSelect);
  }

  // Patch one or more lifecycle/state fields on a meeting.
  // Convene/recess/adjourn actions land in a follow-up slice and
  // will compose against this; the seed uses it to backfill
  // historical timestamps.
  updateMeeting(
    id: string,
    patch: Partial<{
      readonly convenedAt: string | null;
      readonly recessStartedAt: string | null;
      readonly adjournedAt: string | null;
      readonly iepDocVersionN: number | null;
      readonly location: string;
      readonly attendees: readonly MeetingAttendance[];
    }>,
  ): Meeting | undefined {
    const set: Record<string, unknown> = { updatedAt: nowIso() };
    if (patch.convenedAt !== undefined) set["convenedAt"] = patch.convenedAt;
    if (patch.recessStartedAt !== undefined) {
      set["recessStartedAt"] = patch.recessStartedAt;
    }
    if (patch.adjournedAt !== undefined) set["adjournedAt"] = patch.adjournedAt;
    if (patch.iepDocVersionN !== undefined) {
      set["iepDocVersionN"] = patch.iepDocVersionN;
    }
    if (patch.location !== undefined) set["location"] = patch.location;
    if (patch.attendees !== undefined) set["attendees"] = patch.attendees;
    this.#db
      .update(meetingsTable)
      .set(set)
      .where(eq(meetingsTable.id, id))
      .run();
    return this.getMeeting(id);
  }

  getMeeting(id: string): Meeting | undefined {
    const row = this.#db
      .select()
      .from(meetingsTable)
      .where(eq(meetingsTable.id, id))
      .get();
    return row === undefined ? undefined : rowToMeeting(row);
  }

  listMeetingsForMatter(matterId: string): readonly Meeting[] {
    const rows = this.#db
      .select()
      .from(meetingsTable)
      .where(eq(meetingsTable.matterId, matterId))
      .all();
    return rows.map(rowToMeeting);
  }

  listMeetingsForWorkflow(workflowId: string): readonly Meeting[] {
    const rows = this.#db
      .select()
      .from(meetingsTable)
      .where(eq(meetingsTable.workflowId, workflowId))
      .all();
    return rows.map(rowToMeeting);
  }
}
