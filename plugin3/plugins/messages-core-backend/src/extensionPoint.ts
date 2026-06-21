/**
 * The timeline-channel ExtensionPoint — the Change/PR timeline's contribution
 * seam. messages-core OWNS the timeline read (getMatterEvents) but not the list
 * of workflow channels that appear on it: each flow plugin registers its audit
 * channel via a `createBackendModule({ pluginId: "messages" })` that receives
 * this ref in its init deps and calls `addChannel`. The backend analogue of the
 * frontend "owner declares a slot" pattern (cf. caseload.contributors).
 *
 * Boot order guarantees modules init BEFORE the messages plugin, so every
 * channel is present by the time the router is created.
 */
import { createExtensionPoint } from "@keystone/backend-plugin-api";
import type { TimelineChannelRegistry } from "@keystone/plugin-messages-core-common";

export const timelineChannelsExtensionPoint = createExtensionPoint<TimelineChannelRegistry>({
  id: "messages.timelineChannels",
});
