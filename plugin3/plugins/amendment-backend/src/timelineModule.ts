/**
 * amendment-backend's contribution to the CHANGE TIMELINE — registers the "amendment" audit
 * channel into messages-core's timelineChannels ExtensionPoint, so the amendment milestones (requested / response / applied / routed)
 * appear on the matter's Change/PR rail. The sentences themselves are authored
 * at emit time (the TimelineEnvelope in each audit payload); this module only
 * declares the channel.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import { AMENDMENT_PLUGIN_ID } from "@keystone/plugin-amendment-common";

export const amendmentTimelineModule = createBackendModule({
  pluginId: MESSAGES_PLUGIN_ID,
  moduleId: "amendment-timeline",
  register(reg) {
    reg.registerInit({
      deps: { channels: timelineChannelsExtensionPoint },
      init({ channels }) {
        channels.addChannel(AMENDMENT_PLUGIN_ID);
      },
    });
  },
});

export default amendmentTimelineModule;
