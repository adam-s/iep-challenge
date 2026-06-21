// plugin-meeting-notice — the §300.322 parent-notice document
// type plugin.
//
// Owns the meeting_notice DocumentTypeDefinition + renderer.
// Composer + send-binding land in follow-up slices; this slice
// just gives the existing seed stubs a real body shape so Pat
// has something concrete to read when Casey advances an ARD
// through notice_pending.
//
// The notice is parent-facing: family-register copy by default,
// no separate staff register (the staff "register" of a notice
// addressed to the parent is the same notice).

import { definePlugin } from "@plugin/core";
import {
  documentApiRef,
  documentRendererExtensionPoint,
  documentTypeExtensionPoint,
  type DocumentRendererDefinition,
  type DocumentTypeDefinition,
} from "@plugin/document";
import { MATTER_ACCESS_POLICY } from "@plugin/domain-rights";
import { directoryApiRef } from "@plugin/plugin-directory";
import { workflowApiRef } from "@plugin/workflow";
import { renderMeetingNoticeBody } from "./MeetingNoticeRenderer.js";
import {
  createNoticeAction,
  sendNoticeAction,
  updateBodyAction,
} from "./actions.js";

const MEETING_NOTICE_TYPE: DocumentTypeDefinition = {
  id: "meeting_notice",
  label: "Meeting Notice",
  classification: "A_legal",
};

const MEETING_NOTICE_RENDERER: DocumentRendererDefinition = {
  typeId: "meeting_notice",
  renderBody: (document) => renderMeetingNoticeBody(document),
};

const meetingNoticePlugin = definePlugin({
  id: "meeting-notice",
  version: "0.0.0",
  consumes: [documentApiRef, workflowApiRef, directoryApiRef],
  contributes: {
    contributesTo: [documentTypeExtensionPoint, documentRendererExtensionPoint],
    accessControl: {
      policies: [
        // Edit gate. Mirrors iep.updateSections — case manager with
        // a matter-access edge can write; administrators bypass on
        // role. The action handler also gates on doc.state ===
        // "drafted" so already-sent notices can't be modified.
        {
          id: "meeting-notice.updateBody",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              {
                all: [{ role: "case_manager" }, MATTER_ACCESS_POLICY],
              },
            ],
          },
        },
        // Send gate. Same role floor as updateBody — only the
        // case manager (or admin) can send a notice. The action
        // handler additionally enforces (a) state === "drafted"
        // and (b) every §300.322(b) required field populated.
        {
          id: "meeting-notice.send",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              {
                all: [{ role: "case_manager" }, MATTER_ACCESS_POLICY],
              },
            ],
          },
        },
        // Create gate. Same floor — only Casey (or admin) can
        // spin up a new notice draft from an ARD workflow. The
        // handler enforces that the linked workflow is an
        // ARD/annual_review in `proposed` state.
        {
          id: "meeting-notice.create",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              {
                all: [{ role: "case_manager" }, MATTER_ACCESS_POLICY],
              },
            ],
          },
        },
      ],
    },
    auditEmitters: ["meeting-notice.sent"],
    serverActions: {
      updateBody: updateBodyAction,
      send: sendNoticeAction,
      create: createNoticeAction,
    },
  },
  activate(ctx) {
    ctx.extensionPoints.contribute(
      documentTypeExtensionPoint,
      MEETING_NOTICE_TYPE,
    );
    ctx.extensionPoints.contribute(
      documentRendererExtensionPoint,
      MEETING_NOTICE_RENDERER,
    );
    ctx.logger.info(
      "meeting-notice: type + body renderer + 3 actions (updateBody, send, create) online",
    );
  },
});

export default meetingNoticePlugin;

export type {
  MeetingNoticeProfile,
  MeetingNoticeFieldKey,
} from "./types.js";
export { MEETING_NOTICE_KEYS } from "./types.js";
export { renderMeetingNoticeBody } from "./MeetingNoticeRenderer.js";
