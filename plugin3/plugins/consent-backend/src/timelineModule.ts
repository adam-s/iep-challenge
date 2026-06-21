/**
 * consent's contribution to the CHANGE TIMELINE — registers the "consent" audit
 * channel into messages-core's timelineChannels ExtensionPoint, so the consent
 * milestones (requested / granted / refused / revoked) appear on the matter's
 * Change/PR rail. The sentences themselves are authored at emit time (the
 * TimelineEnvelope in each audit payload); this module only declares the channel.
 */
import { createBackendModule } from "@keystone/backend-plugin-api";
import { timelineChannelsExtensionPoint } from "@keystone/plugin-messages-core-backend";
import { MESSAGES_PLUGIN_ID } from "@keystone/plugin-messages-core-common";
import { CONSENT_PLUGIN_ID } from "@keystone/plugin-consent-common";

export const consentTimelineModule = createBackendModule({
  pluginId: MESSAGES_PLUGIN_ID,
  moduleId: "consent-timeline",
  register(reg) {
    reg.registerInit({
      deps: { channels: timelineChannelsExtensionPoint },
      init({ channels }) {
        channels.addChannel(CONSENT_PLUGIN_ID);
      },
    });
  },
});

export default consentTimelineModule;
