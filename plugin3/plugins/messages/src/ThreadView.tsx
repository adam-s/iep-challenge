/**
 * ThreadView — the IEP-as-pull-request conversation: the IEP's title + state pill,
 * then a single Timeline that threads every entry on one rail (the GitHub PR
 * Conversation layout). ThreadView is now THIN: it turns the thread's data into a
 * list of TimelineItems (comments + lifecycle events + the optional merge box +
 * the composer) and hands them to <Timeline>; all rendering lives there. Adding a
 * new entry kind means a new builder in ./timeline/items, not changes here.
 *
 * The IEP's `state` (the PR state) is surfaced as a StatusPill beside the title.
 */
import { useState, type FormEvent, type ReactNode } from "react";
import { Grid, GridColumn, Heading, StatusPill, type StatusTone } from "@keystone/ui";
import { useIdentity } from "@keystone/frontend-plugin-api";
import type { TimelineEvent } from "@keystone/plugin-messages-core-common";
import { useThread } from "./useThread.js";
import { ThreadDocumentIdProvider } from "./ThreadContext.js";
import { Timeline } from "./timeline/Timeline.js";
import type { TimelineItem } from "./timeline/TimelineItem.js";
import { commentItem, composerItem, emptyHintItem, eventItem, mergeBoxItem } from "./timeline/items.js";

/**
 * The IEP document's `state` IS the pull-request state. Map it to a pill (tone
 * carries the icon — never color alone; the label always reads): draft while
 * worked, active/finalized once in effect, terminal when closed.
 */
function iepStatus(state: string): { readonly tone: StatusTone; readonly label: string } {
  switch (state) {
    case "draft":
      return { tone: "info", label: "Draft" };
    case "pending_signatures":
      return { tone: "info", label: "Awaiting signatures" };
    case "active":
    case "finalized":
      return { tone: "success", label: "In effect" };
    case "active_with_exceptions":
      return { tone: "success", label: "In effect — with exceptions" };
    case "rejected":
      return { tone: "danger", label: "Declined" };
    case "revoked":
    case "voided":
    case "superseded":
      return { tone: "danger", label: "Closed" };
    default:
      return { tone: "neutral", label: state.replace(/_/g, " ") };
  }
}

export function ThreadView(props: { readonly documentId: string; readonly mergeBox?: ReactNode; readonly sidePanel?: ReactNode; readonly extraEvents?: readonly TimelineEvent[] }) {
  const { thread, comment } = useThread(props.documentId);
  const me = useIdentity();
  const [draft, setDraft] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (body.length === 0) return;
    comment.mutate(body, { onSuccess: () => setDraft("") });
  }

  if (thread.isPending) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (thread.isError) return <p className="text-sm text-destructive">Couldn’t load the conversation.</p>;

  const { document, comments, events } = thread.data;
  const status = iepStatus(document.state);

  // Assemble the timeline — each kind becomes a TimelineItem; <Timeline> sorts
  // (by order, then time) and renders. Pinned: merge box (90), composer (99).
  const items: TimelineItem[] = [
    ...comments.map((c, i) => commentItem(c, i === 0)),
    ...events.map(eventItem),
    ...(props.extraEvents ?? []).map(eventItem),
    ...(comments.length === 0 ? [emptyHintItem()] : []),
    ...(props.mergeBox !== undefined && props.mergeBox !== null ? [mergeBoxItem(props.mergeBox)] : []),
    composerItem({ meId: me.id, draft, pending: comment.isPending, onChange: setDraft, onSubmit }),
  ];

  const conversation = (
    <div className="grid max-w-3xl gap-4 min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <Heading level={2}>{document.title}</Heading>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>
      <Timeline items={items} />
    </div>
  );

  return (
    <ThreadDocumentIdProvider value={props.documentId}>
      {props.sidePanel != null ? (
        // Our 12-col Grid — conversation 8, side rail 4; stacks (12/12) below `md`.
        // The rail reads the documentId from this same provider.
        <Grid gap="lg">
          <GridColumn span={{ base: 12, md: 8 }}>{conversation}</GridColumn>
          <GridColumn span={{ base: 12, md: 4 }}>
            <aside className="min-w-0">{props.sidePanel}</aside>
          </GridColumn>
        </Grid>
      ) : (
        conversation
      )}
    </ThreadDocumentIdProvider>
  );
}
