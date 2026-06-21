// MatterShellView — presentation for the matter shell. Dumb: renders a
// (ready) MatterShellVM, no API access (component-logic-separation.md). Picks
// the body component from the body discriminator, wires the ProfilePane right
// rail, and assembles PageShell + MatterShell. The breadcrumb arrives
// pre-rendered as a prop (the page renders it through breadcrumbApiRef).
import type { ReactNode } from "react";
import { PageShell } from "@plugin/ui";
import { MatterShell } from "./components/MatterShell.js";
import { MatterOverview } from "./components/MatterOverview.js";
import { FilesTab } from "./components/FilesTab.js";
import { ProfilePane } from "./components/ProfilePane.js";
import type { MatterShellVM } from "./matterShellViewModel.js";

export function MatterShellView({
  vm,
  breadcrumb,
}: {
  readonly vm: Extract<MatterShellVM, { kind: "ready" }>;
  readonly breadcrumb: ReactNode;
}): ReactNode {
  const body: ReactNode =
    vm.body.kind === "files" ? (
      <FilesTab
        matterId={vm.body.matterId}
        documents={vm.body.documents}
        selectedDocId={vm.body.selectedDocId}
        query={vm.body.query}
        sort={vm.body.sort}
        {...(vm.body.composeNoticeWorkflowId !== undefined
          ? { composeNoticeWorkflowId: vm.body.composeNoticeWorkflowId }
          : {})}
      />
    ) : (
      <MatterOverview
        matter={vm.body.matter}
        summary={vm.body.summary}
        importantDates={vm.body.importantDates}
        documents={vm.body.documents}
        parties={vm.body.parties}
        workflows={vm.body.workflows}
        viewerKind={vm.body.viewerKind}
        needsGuardian={vm.body.needsGuardian}
        {...(vm.body.currentIepDocument !== undefined
          ? { currentIepDocument: vm.body.currentIepDocument }
          : {})}
      />
    );

  const rightRail =
    vm.rightRail !== undefined ? (
      <ProfilePane
        document={vm.rightRail.document}
        closeHref={vm.rightRail.closeHref}
        openHref={vm.rightRail.openHref}
        typeLabel={vm.rightRail.typeLabel}
        versionCount={vm.rightRail.versionCount}
        relatedActivity={vm.rightRail.relatedActivity}
      />
    ) : undefined;

  return (
    <PageShell scrollableBody={false}>
      <MatterShell
        matter={vm.matter}
        activeTabId={vm.tab}
        statusPills={vm.statusPills}
        activity={vm.activity}
        breadcrumb={breadcrumb}
        {...(rightRail !== undefined ? { rightRailContent: rightRail } : {})}
      >
        {body}
      </MatterShell>
    </PageShell>
  );
}
