/**
 * manifestation-backend's contribution to the CHANGE TIMELINE — registers the "manifestation" audit
 * channel into messages-core's timelineChannels ExtensionPoint, so the manifestation-review milestones — STAFF-ONLY envelopes (discipline records never render on family timelines)
 * appear on the matter's Change/PR rail. The sentences themselves are authored
 * at emit time (the TimelineEnvelope in each audit payload); this module only
 * declares the channel.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import { MANIFESTATION_PLUGIN_ID } from "@keystone/plugin-manifestation-common";

export const manifestationTimelineModule = createBackendModule({
  pluginId: MESSAGES_PLUGIN_ID,
  moduleId: "manifestation-timeline",
  register(reg) {
    reg.registerInit({
      deps: { channels: timelineChannelsExtensionPoint },
      init({ channels }) {
        channels.addChannel(MANIFESTATION_PLUGIN_ID);
      },
    });
  },
});

export default manifestationTimelineModule;
