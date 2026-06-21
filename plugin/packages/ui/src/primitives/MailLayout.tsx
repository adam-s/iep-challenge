/**
 * MailLayout — Outlook-style 3-pane mail layout (iter 79g).
 *
 *   ┌─ WorkspaceTitleBar (icon + title + meta + actions)
 *   └─ 3 columns:
 *        Folders   — left rail (left slot, ~220px, hidden md-)
 *        List      — middle pane (list slot, ~360px, always visible)
 *        Reading   — right pane (reading slot, flex-1)
 *
 * The middle pane gets an optional `listTabs` row (Focused / Other,
 * persona-scoped folders, anything Outlook puts at the top of the
 * message list). The reading pane is empty-state-friendly: pass
 * `readingEmpty` to render a placeholder when nothing is selected.
 *
 * Used by `/feed` (list-only, empty reading pane) and
 * `/feed/[threadId]` (list + filled reading pane with the selected
 * thread highlighted).
 */
import type { ReactNode } from "react";
import { ViewsTabs, type ViewsTabsTab } from "./ViewsTabs.js";
import {
  WorkspaceTitleBar,
  type WorkspaceTitleBarProps,
} from "./WorkspaceTitleBar.js";

export interface MailLayoutProps {
  /**
   * Optional saved-views strip above the title bar — mirrors the same
   * row on ListWorkspace so /feed sits in the same nav rhythm as
   * /admin/people, /today, /meetings, etc. Each tab is the consumer's
   * own server-rendered Link so deep-linking works.
   */
  readonly views?: {
    readonly label?: string;
    readonly tabs: readonly ViewsTabsTab[];
    readonly newViewLabel?: string;
    readonly onNewView?: () => void;
  };
  readonly titleBar: WorkspaceTitleBarProps;
  /** Left rail — folders, labels, persona-scoped filters. */
  readonly folders?: ReactNode;
  /**
   * Optional tabs above the middle list (Focused / Other, etc).
   * Renders as a hairline-bottomed row inside the list pane.
   */
  readonly listTabs?: ReactNode;
  /** Middle pane — the mail-row list grouped by date. */
  readonly list: ReactNode;
  /** Reading pane — the selected thread. */
  readonly reading?: ReactNode;
  /**
   * Placeholder for the reading pane when nothing is selected.
   * Only used when `reading` is undefined.
   */
  readonly readingEmpty?: ReactNode;
  /**
   * Optional right-rail widget stack — only renders when `reading`
   * is undefined (no thread selected). When a thread is open the
   * reader takes the full remaining width, matching Outlook's
   * one-pane-grows-when-active behavior. Mirrors the right slot on
   * ListWorkspace so /feed's empty state has the same widget-card
   * surface as /today / /meetings.
   */
  readonly rightRail?: ReactNode;
}

export function MailLayout(props: MailLayoutProps): ReactNode {
  const showRightRail =
    props.rightRail !== undefined && props.reading === undefined;
  return (
    <div
      className="flex h-full min-h-0 flex-col bg-canvas"
      
      data-mail-layout="true"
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
      <div
        className="flex flex-1 min-h-0 overflow-hidden bg-canvas"
        
      >
        {props.folders !== undefined && (
          <aside
            className="hidden w-56 shrink-0 flex-col overflow-y-auto border-r lg:flex"
            style={{
              background: "var(--ui-canvas-soft)",
              borderColor: "var(--ui-hairline)",
            }}
            data-pane="folders"
          >
            {props.folders}
          </aside>
        )}
        <section
          className="flex w-full shrink-0 flex-col overflow-hidden border-r md:w-[360px]"
          style={{
            background: "var(--ui-surface)",
            borderColor: "var(--ui-hairline)",
          }}
          data-pane="list"
        >
          {props.listTabs !== undefined && (
            <div
              className="shrink-0 border-b border-hairline"
              
            >
              {props.listTabs}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">{props.list}</div>
        </section>
        <main
          className="hidden min-w-0 flex-1 flex-col overflow-hidden md:flex bg-canvas"
          
          data-pane="reading"
        >
          {props.reading ?? props.readingEmpty ?? null}
        </main>
        {showRightRail && (
          <aside
            className="hidden w-64 shrink-0 flex-col gap-3 overflow-y-auto border-l p-4 xl:flex"
            style={{
              background: "var(--ui-canvas)",
              borderColor: "var(--ui-hairline)",
            }}
            data-pane="right"
          >
            {props.rightRail}
          </aside>
        )}
      </div>
    </div>
  );
}
