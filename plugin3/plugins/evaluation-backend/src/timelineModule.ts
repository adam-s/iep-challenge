/**
 * evaluation-backend's contribution to the CHANGE TIMELINE — registers the "evaluation" audit
 * channel into messages-core's timelineChannels ExtensionPoint, so the evaluation pipeline milestones (proposed / data review / consent / report / handoff)
 * appear on the matter's Change/PR rail. The sentences themselves are authored
 * at emit time (the TimelineEnvelope in each audit payload); this module only
 * declares the channel.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import { EVALUATION_PLUGIN_ID } from "@keystone/plugin-evaluation-common";

export const evaluationTimelineModule = createBackendModule({
  pluginId: MESSAGES_PLUGIN_ID,
  moduleId: "evaluation-timeline",
  register(reg) {
    reg.registerInit({
      deps: { channels: timelineChannelsExtensionPoint },
      init({ channels }) {
        channels.addChannel(EVALUATION_PLUGIN_ID);
      },
    });
  },
});

export default evaluationTimelineModule;
