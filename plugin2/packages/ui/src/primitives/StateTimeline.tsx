import type { CSSProperties, ReactNode } from "react";
import styles from "./StateTimeline.module.css";

export type TimelineNodeStatus =
  | "done"
  | "active"
  | "future"
  | "denied"
  | "terminal";

export interface TimelineNodeBlocker {
  readonly nodeId: string;
  readonly reason: string;
}

export interface TimelineNode {
  readonly id: string;
  readonly timestamp: string | null;
  readonly status: TimelineNodeStatus;
  readonly actor?: string;
  readonly title: string;
  readonly detail?: string;
  readonly children?: readonly TimelineNode[];
   
  readonly href?: string;
  readonly cta?: {
    readonly label: string;
    readonly href: string;
  };
  readonly blockedBy?: readonly TimelineNodeBlocker[];
}

const DOT_GLYPH: Record<TimelineNodeStatus, string> = {
  done: "",
  active: "◐",
  future: "○",
  terminal: "✓",
  denied: "✗",
};

function formatTimestamp(iso: string | null): string {
  if (iso === null) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = Date.now();
  const dayMs = 86_400_000;
  const sameDay =
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() ===
    new Date().setHours(0, 0, 0, 0);
  if (sameDay) {
    return `Today ${d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }
  const ageDays = Math.floor((now - d.getTime()) / dayMs);
  if (ageDays > 0 && ageDays < 7) {
    return `${String(ageDays)}d ago · ${d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

interface RowProps {
  readonly node: TimelineNode;
  readonly indent: number;
  readonly isLast: boolean;
}

function TimelineRow({ node, indent, isLast }: RowProps): ReactNode {
  const indentPx = indent * 24;
  const rowStyle: CSSProperties = { paddingLeft: indentPx };
  const railStyle: CSSProperties = { left: indentPx + 9 };
  const railHidden =
    isLast && (node.children === undefined || node.children.length === 0);

  const subtleLine = [node.actor, node.detail]
    .filter((s): s is string => s !== undefined)
    .join(" · ");

  const rightSlot: ReactNode =
    node.cta !== undefined ? (
      <span className={styles.cta}>{node.cta.label}</span>
    ) : (
      <span className={styles.timestamp}>
        {node.status === "active" && node.timestamp === null
          ? "NOW"
          : node.timestamp !== null
            ? formatTimestamp(node.timestamp)
            : ""}
      </span>
    );

  const rowBody: ReactNode = (
    <div className={styles.rowInner}>
      <span aria-hidden data-status={node.status} className={styles.dot}>
        {DOT_GLYPH[node.status]}
      </span>
      <div className={styles.bodyCol}>
        <div className={styles.titleLine}>
          <span data-status={node.status} className={styles.title}>
            {node.title}
          </span>
          {rightSlot}
        </div>
        {subtleLine.length > 0 && (
          <div className={styles.subtleLine}>{subtleLine}</div>
        )}
        {node.blockedBy !== undefined && node.blockedBy.length > 0 && (
          <ul className={styles.blockedList}>
            {node.blockedBy.map((b, i) => (
              <li
                key={`${node.id}:blockedBy:${String(i)}`}
                className={styles.blockedItem}
              >
                <span aria-hidden className={styles.blockedDash} />
                <span className={styles.blockedLabel}>Blocked by</span>
                <span className={styles.blockedReason}>{b.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );

  const linkTarget = node.cta?.href ?? node.href;

  return (
    <li
      data-timeline-row
      data-row-id={node.id}
      data-status={node.status}
      data-indent={indent}
      className={styles.row}
      style={rowStyle}
    >
      <span
        aria-hidden
        data-rail-hidden={railHidden ? "true" : "false"}
        className={styles.rail}
        style={railStyle}
      />
      {linkTarget !== undefined ? (
        <a
          href={linkTarget}
          data-component="state-timeline-row-link"
          data-row-link=""
          className={styles.rowLink}
          aria-label={node.cta?.label ?? node.title}
        >
          {rowBody}
        </a>
      ) : (
        rowBody
      )}
      {node.children !== undefined && node.children.length > 0 && (
        <ol className={styles.children}>
          {node.children.map((child, i) => (
            <TimelineRow
              key={child.id}
              node={child}
              indent={indent + 1}
              isLast={i === (node.children?.length ?? 0) - 1}
            />
          ))}
        </ol>
      )}
    </li>
  );
}

export interface StateTimelineProps {
  readonly nodes: readonly TimelineNode[];
}

export function StateTimeline({ nodes }: StateTimelineProps): ReactNode {
  return (
    <ol data-component="state-timeline" data-state-timeline className={styles.list}>
      {nodes.map((node, i) => (
        <TimelineRow
          key={node.id}
          node={node}
          indent={0}
          isLast={i === nodes.length - 1}
        />
      ))}
    </ol>
  );
}
