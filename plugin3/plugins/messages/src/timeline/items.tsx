/**
 * The item builders — one per conversation kind. Each turns its domain data into a
 * TimelineItem (node + presentation + body); the <Timeline> renders the rest. To
 * add a new kind, write a builder here and include it where ThreadView assembles
 * the list — the timeline core never changes.
 *
 *   comment      → card,   avatar node           (first one is the heavier "main" post)
 *   event        → inline, tinted icon node      (opened · signed · state_change)
 *   emptyHint    → inline, spacer node           (no comments yet)
 *   mergeBox     → card,   git-merge node, pinned (the iep sign-off box)
 *   composer     → card,   avatar node, pinned    (add a comment)
 */
import { type FormEvent, type ReactNode } from "react";
import { Button, Card, Textarea, Timestamp } from "@keystone/ui";
import { CircleDot, CircleSlash, GitMerge, GitPullRequest, PenLine, Undo2, type LucideIcon } from "lucide-react";
import type { MessageView, TimelineEvent } from "@keystone/plugin-messages-core-common";
import type { NodeTone, TimelineItem } from "./TimelineItem.js";

function humanRole(role: string): string {
  return role.replace(/_/g, " ");
}

/** A comment → an indented card; the first comment in the thread is the "main" post. */
export function commentItem(c: MessageView, main: boolean): TimelineItem {
  return {
    id: c.id,
    at: c.createdAt,
    node: { kind: "avatar", label: c.authorPartyId },
    presentation: "card",
    body: (
      <Card className={`gap-0 overflow-hidden py-0${main ? " border-primary/40" : ""}`}>
        <div className="flex items-center gap-1.5 border-b bg-muted/40 px-3 py-2 text-sm">
          <span className="font-semibold text-foreground">{c.authorPartyId}</span>
          <span className="text-muted-foreground">commented</span>
          <Timestamp value={c.createdAt} relative className="text-xs" />
        </div>
        <div className="whitespace-pre-wrap px-3 py-2.5 text-sm leading-relaxed text-foreground">{c.body}</div>
      </Card>
    ),
  };
}

/** A typed lifecycle event → an inline one-liner: icon node + a sentence + time. */
function describeEvent(e: TimelineEvent): { readonly icon: LucideIcon; readonly tone: NodeTone; readonly text: ReactNode } {
  switch (e.kind) {
    case "opened":
      return { icon: GitPullRequest, tone: "neutral", text: <><span className="font-medium text-foreground">{e.actor}</span> opened this IEP</> };
    case "signed":
      return {
        icon: PenLine,
        tone: "neutral",
        text: (
          <>
            <span className="font-medium text-foreground">{e.actor}</span> signed as {humanRole(e.role ?? "participant")}
            {e.posture !== undefined && e.posture !== "agree" ? ` (${humanRole(e.posture)})` : ""}
          </>
        ),
      };
    case "signature_revoked":
      return {
        icon: Undo2,
        tone: "neutral",
        text: (
          <>
            <span className="font-medium text-foreground">{e.actor}</span> withdrew their {humanRole(e.role ?? "participant")} signature
          </>
        ),
      };
    case "state_change":
      // The §300.300 outcome — plain language per state, never color alone.
      if (e.toState === "rejected") {
        return { icon: CircleSlash, tone: "danger", text: <>The family <span className="font-medium text-foreground">declined</span> this IEP</> };
      }
      if (e.toState === "active_with_exceptions") {
        return {
          icon: GitMerge,
          tone: "success",
          text: <>This IEP is now <span className="font-medium text-foreground">in effect — with noted exceptions</span></>,
        };
      }
      return { icon: GitMerge, tone: "success", text: <>This IEP is now <span className="font-medium text-foreground">in effect</span></> };
    case "milestone":
      return {
        icon: CircleDot,
        tone: "neutral",
        text: (
          <>
            <span className="font-medium text-foreground">{e.title ?? "Milestone"}</span>
            {e.actor !== undefined ? <span className="text-muted-foreground"> · {e.actor}</span> : null}
            {e.detail !== undefined ? <span className="mt-0.5 block text-muted-foreground">{e.detail}</span> : null}
          </>
        ),
      };
  }
}

export function eventItem(e: TimelineEvent): TimelineItem {
  const d = describeEvent(e);
  return {
    id: e.id,
    at: e.at,
    node: { kind: "icon", icon: d.icon, tone: d.tone },
    presentation: "inline",
    body: <>{d.text} <Timestamp value={e.at} relative className="text-xs" /></>,
  };
}

/** Shown only when the thread has no comments yet — a flush hint, no node glyph. */
export function emptyHintItem(): TimelineItem {
  return {
    id: "empty-hint",
    at: "",
    order: 1,
    node: { kind: "none" },
    presentation: "inline",
    body: "No comments yet — start the conversation below.",
  };
}

/** The contributed merge box (iep sign-off) → a pinned card on a git-merge node. */
export function mergeBoxItem(body: ReactNode): TimelineItem {
  return { id: "merge-box", at: "", order: 90, node: { kind: "icon", icon: GitMerge }, presentation: "card", body };
}

/** The comment composer → a pinned card at the very end of the rail. */
export function composerItem(args: {
  readonly meId: string;
  readonly draft: string;
  readonly pending: boolean;
  readonly onChange: (value: string) => void;
  readonly onSubmit: (e: FormEvent) => void;
}): TimelineItem {
  return {
    id: "composer",
    at: "",
    order: 99,
    node: { kind: "avatar", label: args.meId },
    presentation: "card",
    body: (
      <Card className="gap-0 overflow-hidden py-0">
        <form onSubmit={args.onSubmit}>
          <Textarea
            value={args.draft}
            onChange={(e) => args.onChange(e.target.value)}
            placeholder="Add a comment…"
            className="min-h-20 resize-none rounded-none border-0 px-3 py-2.5 text-sm shadow-none focus-visible:ring-0"
          />
          <div className="flex items-center justify-end border-t bg-muted/40 px-3 py-2">
            <Button type="submit" size="sm" disabled={args.pending || args.draft.trim().length === 0}>
              Comment
            </Button>
          </div>
        </form>
      </Card>
    ),
  };
}
