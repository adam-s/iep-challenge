/**
 * eligibility-backend's contribution to the CHANGE TIMELINE — registers the "eligibility" audit
 * channel into messages-core's timelineChannels ExtensionPoint, so the eligibility milestones (opened / convened / determination)
 * appear on the matter's Change/PR rail. The sentences themselves are authored
 * at emit time (the TimelineEnvelope in each audit payload); this module only
 * declares the channel.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import { ELIGIBILITY_PLUGIN_ID } from "@keystone/plugin-eligibility-common";

export const eligibilityTimelineModule = createBackendModule({
  pluginId: MESSAGES_PLUGIN_ID,
  moduleId: "eligibility-timeline",
  register(reg) {
    reg.registerInit({
      deps: { channels: timelineChannelsExtensionPoint },
      init({ channels }) {
        channels.addChannel(ELIGIBILITY_PLUGIN_ID);
      },
    });
  },
});

export default eligibilityTimelineModule;
