// plugin-meeting — the Meeting Event sidecar.
//
// A meeting is one occurrence of an IEP-bearing team gathering
// (ARD, annual review, reevaluation). The ARD workflow row owns
// the legal lifecycle; the Meeting row owns the operational
// per-occurrence detail (when, where, who attended).
//
// Ships the data layer + apiRef (so the meeting detail page renders
// against a seeded Meeting) and one action — `create`, an open-policy
// dispatch invoked by meeting-notice.send to materialize the Meeting
// row when a notice goes out (see the note above createAction below).

import { definePlugin, defineServerAction } from "@plugin/core";
import { applySqliteSchema } from "@plugin/runtime";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { MeetingApi } from "./api.js";
import { meetingApiRef } from "./apiRef.js";
import { bindMeetingApi, getBoundMeetingApi } from "./binding.js";
import { meetingSchemaTables } from "./schema.js";

// meeting.create — invoked by meeting-notice.send to materialize
// the Meeting Event row when a notice goes out. Open policy
// because it's a sibling-plugin dispatch, not a user-facing
// action; the upstream meeting-notice.send is already policy-gated
// (case_manager + matter access).
//
// Reaches the MeetingApi via the bind-on-activate singleton (a
// plugin cannot inject its own ApiRef as a server-action dep —
// same pattern as plugin-iep + plugin-messages).
const createAction = defineServerAction<
  {
    readonly id: string;
    readonly matterId: string;
    readonly workflowId: string;
    readonly iepDocId: string;
    readonly scheduledAt: string;
    readonly location: string;
  },
  { readonly meetingId: string }
>({
  name: "create",
  policy: { kind: "open", reason: "fired by sibling meeting-notice.send" },
  targetShape: { workflowId: "string", matterId: "string" },
  validateInput(raw) {
    if (raw === null || typeof raw !== "object") {
      throw new Error("meeting.create: input must be an object");
    }
    const r = raw as Record<string, unknown>;
    const need = (key: string): string => {
      const v = r[key];
      if (typeof v !== "string" || v.length === 0) {
        throw new Error(`meeting.create: ${key} required`);
      }
      return v;
    };
    return {
      id: need("id"),
      matterId: need("matterId"),
      workflowId: need("workflowId"),
      iepDocId: need("iepDocId"),
      scheduledAt: need("scheduledAt"),
      location: typeof r["location"] === "string" ? r["location"] : "",
    };
  },
  async handler(input) {
    const meetings = getBoundMeetingApi();
    // Idempotent — if Casey re-sends a notice we don't want a
    // second Meeting row.
    const existing = meetings.getMeeting(input.id);
    if (existing !== undefined) {
      return { meetingId: existing.id };
    }
    meetings.createMeeting({
      id: input.id,
      matterId: input.matterId,
      workflowId: input.workflowId,
      iepDocId: input.iepDocId,
      scheduledAt: input.scheduledAt,
      location: input.location,
    });
    return { meetingId: input.id };
  },
});

const meetingPlugin = definePlugin({
  id: "meeting",
  version: "0.0.0",
  consumes: [],
  contributes: {
    apiRefs: [meetingApiRef],
    serverActions: {
      create: createAction,
    },
  },
  activate(ctx) {
    const db = ctx.db.client() as BetterSQLite3Database;
    applySqliteSchema(db, meetingSchemaTables);
    const api = new MeetingApi(db);
    ctx.api.register(meetingApiRef, api);
    bindMeetingApi(api);
    ctx.logger.info(
      "meeting: substrate online (schema applied, api bound, 1 action: create)",
    );
  },
});

export default meetingPlugin;

export { meetingApiRef } from "./apiRef.js";
export { MeetingApi } from "./api.js";
export { meetings, meetingSchemaTables } from "./schema.js";
export type {
  CreateMeetingInput,
  Meeting,
  MeetingAttendance,
} from "./types.js";
