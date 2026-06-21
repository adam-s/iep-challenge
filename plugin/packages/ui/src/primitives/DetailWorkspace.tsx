/**
 * DetailWorkspace — Salesforce-style record-detail template (iter 79a).
 *
 *   ┌─ RecordTabs (open record browser-tabs)
 *   ├─ WorkspaceTitleBar (icon + record name + meta + actions)
 *   ├─ StageProgress (optional — workflow chevrons)
 *   ├─ InnerTabs (Feed / Timeline / Goals / Documents / Related)
 *   └─ 3 columns:
 *        Left   — collapsible cards (record detail, related entities,
 *                  statutory clock)
 *        Center — tab body (Feed → ActivityFeed, others → content)
 *        Right  — widget cards (Milestones, Knowledge, etc.)
 *
 * Generic shell — caller supplies record-specific data via slots.
 * `stages` is optional so detail surfaces without a workflow (e.g.
 * /feed/:threadId) can omit the StageProgress row.
 */
import type { ReactNode } from "react";
import { InnerTabs, type InnerTabsTab } from "./InnerTabs.js";
import {
  StageProgress,
  type Stage,
  type StageProgressProps,
} from "./StageProgress.js";
import { ViewsTabs, type ViewsTabsTab } from "./ViewsTabs.js";
import {
  WorkspaceTitleBar,
  type WorkspaceTitleBarProps,
} from "./WorkspaceTitleBar.js";

export interface DetailWorkspaceProps {
  /** Open-record tab strip. recordKindLabel is the eyebrow ("Cases"). */
  readonly recordTabs?: {
    readonly recordKindLabel: string;
    readonly tabs: readonly ViewsTabsTab[];
  };
  readonly titleBar: WorkspaceTitleBarProps;
  /** Optional StageProgress row. Pass undefined for surfaces without a workflow. */
  readonly stages?: {
    readonly stages: readonly Stage[];
    readonly cta?: StageProgressProps["cta"];
  };
  readonly innerTabs: {
    readonly tabs: readonly InnerTabsTab[];
    readonly activeId: string;
  };
  /** Left rail — typically CollapsibleCard stack. */
  readonly left?: ReactNode;
  /** Center — tab body. */
  readonly center: ReactNode;
  /** Right rail — typically WidgetCard stack. */
  readonly right?: ReactNode;
}

export function DetailWorkspace(props: DetailWorkspaceProps): ReactNode {
  return (
    <div
      className="flex h-full min-h-0 flex-col bg-canvas"
      
      data-detail-workspace
    >
      {props.recordTabs !== undefined && (
        <ViewsTabs
          label={props.recordTabs.recordKindLabel}
          tabs={props.recordTabs.tabs}
        />
      )}
      <WorkspaceTitleBar {...props.titleBar} />
      {props.stages !== undefined && (
        <div
          className="border-b px-4 py-2 border-hairline"
          
        >
          <StageProgress
            stages={props.stages.stages}
            {...(props.stages.cta !== undefined
              ? { cta: props.stages.cta }
              : {})}
          />
        </div>
      )}
      <InnerTabs
        tabs={props.innerTabs.tabs}
        activeId={props.innerTabs.activeId}
      />
      <div
        className="flex flex-1 min-h-0 gap-4 p-4 overflow-auto bg-canvas"
        
      >
        {props.left !== undefined && (
          <aside
            className="hidden w-72 shrink-0 flex-col gap-3 lg:flex"
            data-pane="left"
          >
            {props.left}
          </aside>
        )}
        <main className="min-w-0 flex-1" data-pane="center">
          {props.center}
        </main>
        {props.right !== undefined && (
          <aside
            className="hidden w-72 shrink-0 flex-col gap-3 xl:flex"
            data-pane="right"
          >
            {props.right}
          </aside>
        )}
      </div>
    </div>
  );
}
