/**
 * The one file that names every plugin installed in this deployment.
 *
 * Plugins are explicitly listed, never auto-discovered. Activation
 * order is determined by the host's topological sort on `consumes`,
 * not by array order here.
 */
import amendmentPlugin from "@plugin/plugin-amendment";
import breadcrumbPlugin from "@plugin/plugin-breadcrumb";
import consentPlugin from "@plugin/plugin-consent";
import documentPlugin from "@plugin/plugin-document";
import directoryPlugin from "@plugin/plugin-directory";
import eligibilityPlugin from "@plugin/plugin-eligibility";
import evaluationPlugin from "@plugin/plugin-evaluation";
import iepPlugin from "@plugin/plugin-iep";
import iepMeetingPlugin from "@plugin/plugin-iep-meeting";
import lessonPlugin from "@plugin/plugin-lesson";
import manifestationPlugin from "@plugin/plugin-manifestation";
import matterPlugin from "@plugin/plugin-matter";
import matterWorkspacePlugin from "@plugin/plugin-matter-workspace";
import meetingPlugin from "@plugin/plugin-meeting";
import meetingNoticePlugin from "@plugin/plugin-meeting-notice";
import messagesPlugin from "@plugin/plugin-messages";
import modifiedLessonPlugin from "@plugin/plugin-modified-lesson";
import pwnPlugin from "@plugin/plugin-pwn";
import workflowPlugin from "@plugin/plugin-workflow";

export const plugins = [
  breadcrumbPlugin,
  matterPlugin,
  workflowPlugin,
  documentPlugin,
  pwnPlugin,
  iepPlugin,
  iepMeetingPlugin,
  amendmentPlugin,
  consentPlugin,
  evaluationPlugin,
  eligibilityPlugin,
  manifestationPlugin,
  lessonPlugin,
  modifiedLessonPlugin,
  directoryPlugin,
  matterWorkspacePlugin,
  meetingPlugin,
  meetingNoticePlugin,
  messagesPlugin,
] as const;
