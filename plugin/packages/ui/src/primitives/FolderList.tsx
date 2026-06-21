/**
 * FolderList + FolderItem — Outlook left-rail folder/label navigation
 * (iter 79g).
 *
 *   Folders
 *   ──────────
 *   📥  Inbox            12
 *   ✉️   Sent
 *   🗑️   Trash
 *
 *   Labels
 *   ──────────
 *   ●  Action needed     4
 *   ●  Notices
 *   ●  Schedule
 *
 * Each FolderItem is a real `<a>` so each folder is its own URL
 * (?folder=focused / ?folder=other / ?label=action-needed, etc).
 * Active state matches Outlook's accent-soft pill.
 */
import type { ReactNode } from "react";
import { Link } from "../Link.js";

export interface FolderItemProps {
  readonly href: string;
  readonly label: string;
  readonly icon?: ReactNode;
  readonly count?: number;
  readonly active?: boolean;
  readonly dotColor?: string;
}

export function FolderItem(props: FolderItemProps): ReactNode {
  const active = props.active === true;
  return (
    <Link
      href={props.href}
      data-folder-item="true"
      data-active={active ? "true" : undefined}
      className="flex items-center gap-2 rounded-[var(--ui-radius-md)] px-2 py-1.5 no-underline transition-colors hover:bg-[color:var(--ui-canvas-soft-2)]"
      style={{
        background: active ? "var(--ui-accent-soft)" : "transparent",
        color: active ? "var(--ui-accent-strong)" : "var(--ui-ink-soft)",
        fontSize: "var(--ui-text-body)",
        fontWeight: active ? 600 : 500,
      }}
    >
      {props.dotColor !== undefined && (
        <span
          className="inline-block rounded-full"
          style={{
            width: "var(--ui-status-dot-size)",
            height: "var(--ui-status-dot-size)",
            background: props.dotColor,
          }}
        />
      )}
      {props.icon !== undefined && (
        <span className="shrink-0">{props.icon}</span>
      )}
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
      {props.count !== undefined && (
        <span
          className="shrink-0 tabular-nums"
          style={{
            fontSize: "var(--ui-text-meta)",
            color: active ? "var(--ui-accent-strong)" : "var(--ui-subtle)",
            fontWeight: active ? 600 : 500,
          }}
        >
          {props.count}
        </span>
      )}
    </Link>
  );
}

export interface FolderListProps {
  readonly title?: string;
  readonly children: ReactNode;
}

export function FolderList(props: FolderListProps): ReactNode {
  return (
    <nav className="flex flex-col gap-0.5 px-2 py-3" data-folder-list="true">
      {props.title !== undefined && (
        <h3
          className="px-2 pb-1.5 pt-1"
          style={{
            fontSize: "var(--ui-text-label)",
            lineHeight: "var(--ui-text-label-leading)",
            letterSpacing: "var(--ui-tracking-eyebrow)",
            textTransform: "uppercase",
            color: "var(--ui-muted)",
            fontWeight: 600,
          }}
        >
          {props.title}
        </h3>
      )}
      {props.children}
    </nav>
  );
}
