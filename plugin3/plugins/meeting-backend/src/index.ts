/**
 * @keystone/plugin-meeting-backend — the meeting event sidecar as a backend
 * service (SVC archetype, like the PRIMs). Owns the `meetings` table; exposes
 * MeetingService via meetingServiceRef for meeting-notice / iep-meeting to
 * inject (they create + advance the event). No UI/tRPC yet.
 *
 * Wiring: `apps/backend` does `backend.add(meetingServiceFactory)` once.
 */
import { coreServices, createServiceFactory, createServiceRef } from "@keystone/backend-plugin-api";
import type { DatabaseService } from "@keystone/backend-plugin-api";
import { createMeetingService, ensureMeetingTables, type MeetingService } from "./service.js";

export type { MeetingService } from "./service.js";
export { createMeetingService, ensureMeetingTables } from "./service.js";
export { meetings, meetingSchemaTables } from "./schema.js";

/** The seam downstream backends inject to create/read/advance meetings. */
export const meetingServiceRef = createServiceRef<MeetingService>({ id: "plugin.meeting.service" });

export const meetingServiceFactory = createServiceFactory({
  service: meetingServiceRef,
  deps: { database: coreServices.database },
  async factory({ database }) {
    const db = await (database as DatabaseService).getClient();
    ensureMeetingTables(db);
    return createMeetingService(db);
  },
});

export default meetingServiceFactory;
