/**
 * interop's contribution to the CHANGE TIMELINE — registers the "interop" audit
 * channel into messages-core's timelineChannels ExtensionPoint, so the
 * staff-visible "Student roster synced" events render on a matter's rail. The
 * sentences are authored at emit time (the TimelineEnvelope in each payload);
 * this module only declares the channel.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import { INTEROP_PLUGIN_ID } from "@keystone/plugin-interop-common";

export const interopTimelineModule = createBackendModule({
  pluginId: MESSAGES_PLUGIN_ID,
  moduleId: "interop-timeline",
  register(reg) {
    reg.registerInit({
      deps: { channels: timelineChannelsExtensionPoint },
      init({ channels }) {
        channels.addChannel(INTEROP_PLUGIN_ID);
      },
    });
  },
});

export default interopTimelineModule;
