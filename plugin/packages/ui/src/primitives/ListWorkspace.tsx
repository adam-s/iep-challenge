/**
 * ListWorkspace — Salesforce-style list-page template (iter 79a).
 *
 *   ┌─ ViewsTabs (saved views)
 *   ├─ WorkspaceTitleBar (icon + title + meta + actions)
 *   ├─ InnerTabs (table / cards / activity)
 *   └─ 3 columns:
 *        Left   — facet cards (left slot, hidden lg-)
 *        Center — table + toolbar (center slot, always visible)
 *        Right  — widget cards (right slot, hidden xl-)
 *
 * Captures the byte-for-byte shape of StaffWorkspace + StudentsWorkspace
 * so non-admin lists reach the same shell in ~30 LOC of page code.
 */
import type { ReactNode } from "react";
import { InnerTabs, type InnerTabsTab } from "./InnerTabs.js";
import { ViewsTabs, type ViewsTabsTab } from "./ViewsTabs.js";
import {
  WorkspaceTitleBar,
  type WorkspaceTitleBarProps,
} from "./WorkspaceTitleBar.js";

export interface ListWorkspaceProps {
  /** Saved-view tab strip. Pass undefined to omit. */
  readonly views?: {
    readonly label?: string;
    readonly tabs: readonly ViewsTabsTab[];
    readonly newViewLabel?: string;
    readonly onNewView?: () => void;
  };
  readonly titleBar: WorkspaceTitleBarProps;
  /** Inner uppercase tab strip under the title bar. Pass undefined to omit. */
  readonly innerTabs?: {
    readonly tabs: readonly InnerTabsTab[];
    readonly activeId: string;
  };
  /** Left rail slot — typically a stack of CollapsibleCard facets. */
  readonly left?: ReactNode;
  /** Center slot — typically PageToolbar + DataTable in a bordered card. */
  readonly center: ReactNode;
  /**
   * Surface variant for the center pane:
   *   - "card" (default): bordered white surface — right for DataTables.
   *   - "raw": transparent flex container — right when the center
   *     already has its own cards / sections (no nested-card anti-
   *     pattern).
   */
  readonly centerVariant?: "card" | "raw";
  /** Right rail slot — typically a stack of WidgetCards. */
  readonly right?: ReactNode;
}

export function ListWorkspace(props: ListWorkspaceProps): ReactNode {
  return (
    <div
      className="flex h-full min-h-0 flex-col bg-canvas"
      
      data-list-workspace
    >
      {props.views !== undefined && (
        <ViewsTabs
          label={props.views.label ?? "Views"}
          tabs={props.views.tabs}
          {...(props.views.newViewLabel !== undefined
            ? { newViewLabel: props.views.newViewLabel }
            : {})}
          {...(props.views.onNewView !== undefined
            ? { onNewView: props.views.onNewView }
            : {})}
        />
      )}
      <WorkspaceTitleBar {...props.titleBar} />
      {props.innerTabs !== undefined && (
        <InnerTabs
          tabs={props.innerTabs.tabs}
          activeId={props.innerTabs.activeId}
        />
      )}
      <div
        className="flex flex-1 min-h-0 gap-4 p-4 overflow-auto bg-canvas"
        
      >
        {props.left !== undefined && (
          <aside
            className="hidden w-64 shrink-0 flex-col gap-3 lg:flex"
            data-pane="left"
          >
            {props.left}
          </aside>
        )}
        {props.centerVariant === "raw" ? (
          <main
            className="flex min-w-0 flex-1 flex-col"
            data-pane="center"
          >
            {props.center}
          </main>
        ) : (
          <main
            className="flex min-w-0 flex-1 flex-col border"
            style={{
              background: "var(--ui-surface)",
              borderRadius: "var(--ui-radius-md)",
              borderColor: "var(--ui-hairline)",
            }}
            data-pane="center"
          >
            {props.center}
          </main>
        )}
        {props.right !== undefined && (
          <aside
            className="hidden w-64 shrink-0 flex-col gap-3 xl:flex"
            data-pane="right"
          >
            {props.right}
          </aside>
        )}
      </div>
    </div>
  );
}
