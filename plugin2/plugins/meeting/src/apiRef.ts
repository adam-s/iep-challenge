import { createApiRef } from "@plugin/core";
import type { MeetingApi } from "./api.js";

export const meetingApiRef = createApiRef<MeetingApi>({
  id: "plugin.meeting.api",
});
