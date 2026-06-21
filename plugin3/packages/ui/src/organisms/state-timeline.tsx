import type { CSSProperties, ReactNode } from "react";
import { Check, TriangleAlert, X } from "lucide-react";
import { cn } from "../lib/cn.js";

// StateTimeline — a vertical, NESTED chronology rail. Lifted from design-system
// VERBATIM (only the import paths + the Link/Timestamp plumbing are adapted to
// our app). Distinct from the other two timeline-ish primitives:
//   • Timeline   — a flat, single-level activity feed.
//   • StateRibbon — ONE workflow's horizontal stepper (+ branches).
//   • StateTimeline — a TREE: workflows with sub-steps and nested child
//     workflows, each row carrying a status, owner, timestamp, and optional
//     blockers/CTA. A 1px rail runs through the dot column and continues past a
//     parent's children, so the hierarchy reads at a glance.
//
// Status tones match StateRibbon: active = solid indigo (the current step),
// done = indigo check (a passed step), future = hollow, terminal = green check
// (a successful end), denied = red ✗. Rows become a link via `href`.

export type TimelineStatus = "done" | "active" | "future" | "terminal" | "denied";

export type StateTimelineNode = {
  id: string;
  title: string;
  status: TimelineStatus;
  // Pre-formatted timestamp (e.g. "May 27, 11:39 PM"). An active node with no
  // `when` shows a "NOW" marker.
  when?: string;
  // Owner + detail join into the one subtle line under the title.
  actor?: string;
  detail?: string;
  // A whole-row link, or a trailing accent CTA label that links.
  href?: string;
  cta?: { label: string; href: string };
  // What's holding this node up — rendered as a warning line beneath it.
  blockedBy?: { reason: string }[];
  // A heads-up about this node that isn't a blocker — e.g. it diverges from the
  // expected sequence (started ahead of a prerequisite). Warning-toned line.
  flag?: { label: string };
  children?: readonly StateTimelineNode[];
};

const INDENT_PX = 24;
const DOT_CENTER_PX = 8; // half of size-4 (16px) — where the rail sits

const DOT: Record<TimelineStatus, { cls: string; icon?: typeof Check }> = {
  done: { cls: "border-primary bg-primary/10 text-primary", icon: Check },
  active: { cls: "border-primary bg-primary text-primary-foreground" },
  future: { cls: "border-border bg-card" },
  terminal: { cls: "border-status-ok-border bg-status-ok-surface text-status-ok-fg", icon: Check },
  denied: { cls: "border-status-overdue-border bg-status-overdue-surface text-status-overdue-fg", icon: X },
};

export function StateTimeline({
  nodes,
  className,
  selectedId,
  onSelect,
}: {
  nodes: readonly StateTimelineNode[];
  className?: string;
  /** Highlight the selected row (for a split detail view). */
  selectedId?: string | undefined;
  /** When set, rows become clickable buttons (visual unchanged) instead of links. */
  onSelect?: ((node: StateTimelineNode) => void) | undefined;
}) {
  return (
    <ol data-component="state-timeline" className={cn("flex flex-col", className)}>
      {nodes.map((node, i) => (
        <TimelineRow key={node.id} node={node} indent={0} isLast={i === nodes.length - 1} selectedId={selectedId} onSelect={onSelect} />
      ))}
    </ol>
  );
}

function TimelineRow({
  node,
  indent,
  isLast,
  selectedId,
  onSelect,
}: {
  node: StateTimelineNode;
  indent: number;
  isLast: boolean;
  selectedId?: string | undefined;
  onSelect?: ((node: StateTimelineNode) => void) | undefined;
}) {
  const indentPx = indent * INDENT_PX;
  const hasChildren = !!node.children?.length;
  // Hide the rail only on a last LEAF, so a branch doesn't dangle a line; a
  // parent's rail keeps running (it spans its children below).
  const railHidden = isLast && !hasChildren;
  const subtitle = [node.actor, node.detail].filter(Boolean).join(" · ");
  const tone = DOT[node.status];
  const linkTarget = node.cta?.href ?? node.href;

  const rightSlot: ReactNode = node.cta ? (
    <span className="ml-auto shrink-0 text-label font-medium text-primary">{node.cta.label}</span>
  ) : node.status === "active" && !node.when ? (
    <span className="ml-auto shrink-0 rounded-full bg-surface-accent px-1.5 text-micro font-medium uppercase tracking-[0.12em] text-primary">
      Now
    </span>
  ) : node.when ? (
    <span className="ml-auto shrink-0 text-label tabular-nums text-muted-foreground">{node.when}</span>
  ) : null;

  const body = (
    <div className="flex items-start gap-3 py-1.5">
      <span
        aria-hidden
        className={cn(
          "relative z-10 mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
          tone.cls,
        )}
      >
        {tone.icon ? <tone.icon className="size-2.5" strokeWidth={3} /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <span
            className={cn(
              "min-w-0 truncate text-body",
              node.status === "future" ? "text-muted-foreground" : "text-foreground",
              node.status === "active" && "font-medium",
            )}
          >
            {node.title}
          </span>
          {rightSlot}
        </div>
        {subtitle ? (
          <div className="mt-0.5 truncate text-label text-muted-foreground">{subtitle}</div>
        ) : null}
        {node.blockedBy?.length ? (
          <ul className="mt-1 flex flex-col gap-0.5">
            {node.blockedBy.map((b, i) => (
              <li key={i} className="flex items-center gap-1.5 text-label text-status-warning-fg">
                <span className="text-micro font-medium uppercase tracking-[0.12em]">Blocked by</span>
                <span className="truncate text-muted-foreground">{b.reason}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {node.flag ? (
          <div className="mt-1 flex items-center gap-1.5 text-label text-status-warning-fg">
            <TriangleAlert aria-hidden className="size-3 shrink-0" />
            <span className="truncate">{node.flag.label}</span>
          </div>
        ) : null}
      </div>
    </div>
  );

  const railStyle: CSSProperties = { left: indentPx + DOT_CENTER_PX };
  const rowStyle: CSSProperties = { paddingLeft: indentPx };

  return (
    <li data-timeline-row data-status={node.status} className="relative" style={rowStyle}>
      <span
        aria-hidden
        className={cn("absolute top-0 bottom-0 w-px", railHidden ? "bg-transparent" : "bg-border")}
        style={railStyle}
      />
      {onSelect ? (
        <button
          type="button"
          aria-current={selectedId === node.id}
          onClick={() => onSelect(node)}
          className={cn(
            "-mx-1.5 block w-full rounded-md px-1.5 text-left transition-colors hover:bg-surface-sunk",
            selectedId === node.id && "bg-surface-sunk",
          )}
        >
          {body}
        </button>
      ) : linkTarget ? (
        <a
          href={linkTarget}
          aria-label={node.cta?.label ?? node.title}
          className="-mx-1.5 block rounded-md px-1.5 transition-colors hover:bg-surface-sunk"
        >
          {body}
        </a>
      ) : (
        body
      )}
      {hasChildren ? (
        <ol className="flex flex-col">
          {node.children!.map((child, i) => (
            <TimelineRow
              key={child.id}
              node={child}
              indent={indent + 1}
              isLast={i === node.children!.length - 1}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </ol>
      ) : null}
    </li>
  );
}
