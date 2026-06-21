/**
 * Timeline — the ONE renderer for the conversation feed. It draws a single
 * vertical connector line and threads a sorted list of TimelineItems onto it,
 * each as: a rail node (avatar · tinted icon · spacer) + a body shell (an indented
 * card, or a flush inline line). Comments, lifecycle events, the merge box and the
 * composer all flow through here — no per-type branching lives in the caller.
 */
import { Avatar, AvatarFallback } from "@keystone/ui";
import type { RailNode, TimelineItem } from "./TimelineItem.js";

function initials(id: string): string {
  return id.slice(0, 2).toUpperCase();
}

const NODE_TONE = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
} as const;

/** The rail node: an avatar (people), a tinted icon circle (events), or a spacer. */
function TimelineNode({ node }: { readonly node: RailNode }) {
  if (node.kind === "avatar") {
    return (
      <Avatar className="relative z-10 size-8 ring-4 ring-background">
        <AvatarFallback className="text-xs">{initials(node.label)}</AvatarFallback>
      </Avatar>
    );
  }
  if (node.kind === "icon") {
    const Icon = node.icon;
    return (
      <span className={`relative z-10 flex size-8 items-center justify-center rounded-full ring-4 ring-background ${NODE_TONE[node.tone ?? "neutral"]}`}>
        <Icon className="size-4 shrink-0" aria-hidden />
      </span>
    );
  }
  // "none" — a spacer that keeps the body column aligned; the line shows through.
  return <span aria-hidden className="size-8 shrink-0" />;
}

export function Timeline({ items }: { readonly items: readonly TimelineItem[] }) {
  const ordered = [...items].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0),
  );
  return (
    <ol className="relative grid gap-3">
      {/* the connector line, centered under the size-8 nodes (left-4 = 16px) */}
      <span aria-hidden className="absolute bottom-4 left-4 top-4 w-px -translate-x-1/2 bg-border" />
      {ordered.map((it) => (
        <li key={it.id} className={`relative flex gap-3 ${it.presentation === "card" ? "items-start" : "items-center"}`}>
          <TimelineNode node={it.node} />
          <div className={`min-w-0 flex-1 ${it.presentation === "inline" ? "text-sm text-muted-foreground" : ""}`}>{it.body}</div>
        </li>
      ))}
    </ol>
  );
}
