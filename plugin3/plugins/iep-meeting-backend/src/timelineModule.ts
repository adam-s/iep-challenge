/**
 * iep-meeting-backend's contribution to the CHANGE TIMELINE — registers the "iep-meeting" audit
 * channel into messages-core's timelineChannels ExtensionPoint, so the ARD/meeting milestones (proposed / notice / convened / adjourned / signatures)
 * appear on the matter's Change/PR rail. The sentences themselves are authored
 * at emit time (the TimelineEnvelope in each audit payload); this module only
 * declares the channel.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import { IEP_MEETING_PLUGIN_ID } from "@keystone/plugin-iep-meeting-common";

export const iepMeetingTimelineModule = createBackendModule({
  pluginId: MESSAGES_PLUGIN_ID,
  moduleId: "iep-meeting-timeline",
  register(reg) {
    reg.registerInit({
      deps: { channels: timelineChannelsExtensionPoint },
      init({ channels }) {
        channels.addChannel(IEP_MEETING_PLUGIN_ID);
      },
    });
  },
});

export default iepMeetingTimelineModule;
