import { definePlugin } from "@plugin/core";
import { documentApiRef } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import { meetingApiRef } from "@plugin/plugin-meeting";
import { breadcrumbApiRef } from "@plugin/plugin-breadcrumb";
import { NavItemBlueprint, PageBlueprint } from "@plugin/ui";
import { workflowApiRef } from "@plugin/workflow";
import { DeadlinesPage } from "./DeadlinesPage.js";
import { DocumentPage } from "./DocumentPage.js";
import { DocumentEditPage } from "./DocumentEditPage.js";
import { MatterListPage } from "./MatterListPage.js";
import { MeetingDetailPage } from "./MeetingDetailPage.js";
import { MatterShellPage } from "./MatterShellPage.js";
import { WorkflowDetailPage } from "./WorkflowDetailPage.js";
import { WorkflowsPage } from "./WorkflowsPage.js";
import { FolderIcon } from "./icons/FolderIcon.js";
import { seedFromMockData } from "./seed.js";
import { seedDemoMeetings } from "./meeting-seed.js";
import { seedDemoWorkflows } from "./workflow-seed.js";

const matterWorkspacePlugin = definePlugin({
  id: "matter-workspace",
  version: "0.0.0",
  consumes: [
    documentApiRef,
    matterApiRef,
    breadcrumbApiRef,
    workflowApiRef,
    meetingApiRef,
  ],
  contributes: {
    extensions: [
      PageBlueprint.create({
        name: "matters-list",
        path: "/",
        title: "Matters",
        render: MatterListPage,
      }),
      PageBlueprint.create({
        name: "matter-shell",
        path: "/matters/:matterId",
        title: "Matter",
        render: MatterShellPage,
      }),
      PageBlueprint.create({
        name: "document-page",
        path: "/matters/:matterId/documents/:documentId",
        title: "Document",
        render: DocumentPage,
      }),
      PageBlueprint.create({
        name: "document-edit",
        path: "/matters/:matterId/documents/:documentId/edit",
        title: "Edit Document",
        render: DocumentEditPage,
      }),
      PageBlueprint.create({
        name: "workflow-detail",
        path: "/matters/:matterId/workflows/:workflowId",
        title: "Workflow",
        render: WorkflowDetailPage,
      }),
      PageBlueprint.create({
        name: "meeting-detail",
        path: "/matters/:matterId/meetings/:meetingId",
        title: "Meeting",
        render: MeetingDetailPage,
      }),
      PageBlueprint.create({
        name: "deadlines",
        path: "/deadlines",
        title: "Deadlines",
        render: DeadlinesPage,
      }),
      PageBlueprint.create({
        name: "workflows",
        path: "/workflows",
        title: "Workflows",
        render: WorkflowsPage,
      }),
      NavItemBlueprint.create({
        name: "nav-matters",
        label: "Matters",
        href: "/",
        order: 10,
        icon: FolderIcon,
      }),
      NavItemBlueprint.create({
        name: "nav-workflows",
        label: "Workflows",
        href: "/workflows",
        order: 20,
      }),
      NavItemBlueprint.create({
        name: "nav-deadlines",
        label: "Deadlines",
        href: "/deadlines",
        order: 30,
      }),
    ],
  },
  activate(ctx) {
    const docs = ctx.api.get(documentApiRef);
    const matters = ctx.api.get(matterApiRef);
    const workflows = ctx.api.get(workflowApiRef);
    const meetings = ctx.api.get(meetingApiRef);
    const seeded = seedFromMockData(docs, matters);
    const wfSeeded = seedDemoWorkflows(workflows);
    const mtgSeeded = seedDemoMeetings(meetings);
    ctx.logger.info(
      `matter-workspace: activated; documents=${String(seeded.documents)}, matters=${String(seeded.matters)}, audit+=${String(seeded.audit)}, workflows+=${String(wfSeeded.created)}, meetings+=${String(mtgSeeded.created)}`,
    );
  },
});

export default matterWorkspacePlugin;
// Page selector — exported so the /workflows dashboard's logic is testable
// headless and reusable without the page (component-logic-separation.md).
export { workflowsView, type WorkflowsVM } from "./workflowsViewModel.js";
export { deadlinesView, type DeadlinesVM } from "./deadlinesViewModel.js";
export { matterListView, type MatterListVM } from "./matterListViewModel.js";
export {
  matterShellView,
  type MatterShellVM,
  type MatterShellBodyVM,
  type MatterShellRightRailVM,
} from "./matterShellViewModel.js";
export { documentView, type DocumentVM } from "./documentViewModel.js";
export {
  workflowDetailView,
  type WorkflowDetailVM,
  type WorkflowStepActionVM,
} from "./workflowDetailViewModel.js";
export {
  meetingDetailView,
  type MeetingDetailVM,
  type MeetingAttendeeVM,
} from "./meetingDetailViewModel.js";
export { iepComposerView, type IepComposerVM } from "./iepComposerViewModel.js";
export { pwnComposerView, type PwnComposerVM } from "./pwnComposerViewModel.js";
export {
  meetingNoticeComposerView,
  type MeetingNoticeComposerVM,
} from "./meetingNoticeComposerViewModel.js";
