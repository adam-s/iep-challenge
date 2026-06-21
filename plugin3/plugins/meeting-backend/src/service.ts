/**
 * MeetingService — substrate CRUD on the `meetings` event sidecar. createMeeting
 * is idempotent (returns the existing row for a known id, since it's typically
 * fired by a sibling action). updateMeeting patches the timestamp/attendance
 * columns. Exposed via meetingServiceRef for the meeting-notice / iep-meeting
 * surfaces to inject.
 */
import { eq, sql } from "drizzle-orm";
import type { DrizzleClient } from "@keystone/backend-plugin-api";
import type { CreateMeetingInput, Meeting, MeetingAttendance, UpdateMeetingInput } from "@keystone/plugin-meeting-common";
import { meetings } from "./schema.js";

export interface MeetingService {
  /** Idempotent: returns the existing meeting for a known id rather than re-inserting. */
  createMeeting(input: CreateMeetingInput): Meeting;
  getMeeting(id: string): Meeting | undefined;
  listMeetingsForMatter(matterId: string): readonly Meeting[];
  listMeetingsForWorkflow(workflowId: string): readonly Meeting[];
  updateMeeting(id: string, patch: UpdateMeetingInput): Meeting | undefined;
}

export function ensureMeetingTables(db: DrizzleClient): void {
  db.run(
    sql`CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      matter_id TEXT NOT NULL,
      workflow_id TEXT NOT NULL,
      iep_doc_id TEXT NOT NULL,
      iep_doc_version_n INTEGER,
      scheduled_at TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      convened_at TEXT,
      recess_started_at TEXT,
      adjourned_at TEXT,
      attendees TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  );
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_meetings_by_matter ON meetings (matter_id)`);
  db.run(sql`CREATE INDEX IF NOT EXISTS idx_meetings_by_workflow ON meetings (workflow_id)`);
}

function nowIso(): string {
  return new Date().toISOString();
}

function rowToMeeting(row: typeof meetings.$inferSelect): Meeting {
  return {
    id: row.id,
    matterId: row.matterId,
    workflowId: row.workflowId,
    iepDocId: row.iepDocId,
    iepDocVersionN: row.iepDocVersionN ?? undefined,
    scheduledAt: row.scheduledAt,
    location: row.location,
    convenedAt: row.convenedAt ?? undefined,
    recessStartedAt: row.recessStartedAt ?? undefined,
    adjournedAt: row.adjournedAt ?? undefined,
    attendees: (row.attendees ?? []) as readonly MeetingAttendance[],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createMeetingService(db: DrizzleClient): MeetingService {
  const service: MeetingService = {
    createMeeting(input) {
      const existing = service.getMeeting(input.id);
      if (existing !== undefined) return existing; // idempotent
      const now = nowIso();
      const row = {
        id: input.id,
        matterId: input.matterId,
        workflowId: input.workflowId,
        iepDocId: input.iepDocId,
        iepDocVersionN: null,
        scheduledAt: input.scheduledAt,
        location: input.location ?? "",
        convenedAt: null,
        recessStartedAt: null,
        adjournedAt: null,
        attendees: [] as readonly MeetingAttendance[],
        createdAt: now,
        updatedAt: now,
      };
      db.insert(meetings).values(row).run();
      return rowToMeeting(row);
    },

    getMeeting(id) {
      const row = db.select().from(meetings).where(eq(meetings.id, id)).get();
      return row === undefined ? undefined : rowToMeeting(row);
    },

    listMeetingsForMatter(matterId) {
      return db.select().from(meetings).where(eq(meetings.matterId, matterId)).all().map(rowToMeeting);
    },

    listMeetingsForWorkflow(workflowId) {
      return db.select().from(meetings).where(eq(meetings.workflowId, workflowId)).all().map(rowToMeeting);
    },

    updateMeeting(id, patch) {
      const existing = service.getMeeting(id);
      if (existing === undefined) return undefined;
      const set: Record<string, unknown> = { updatedAt: nowIso() };
      if (patch.convenedAt !== undefined) set["convenedAt"] = patch.convenedAt;
      if (patch.recessStartedAt !== undefined) set["recessStartedAt"] = patch.recessStartedAt;
      if (patch.adjournedAt !== undefined) set["adjournedAt"] = patch.adjournedAt;
      if (patch.iepDocVersionN !== undefined) set["iepDocVersionN"] = patch.iepDocVersionN;
      if (patch.location !== undefined) set["location"] = patch.location;
      if (patch.attendees !== undefined) set["attendees"] = patch.attendees;
      db.update(meetings).set(set).where(eq(meetings.id, id)).run();
      return service.getMeeting(id);
    },
  };
  return service;
}
