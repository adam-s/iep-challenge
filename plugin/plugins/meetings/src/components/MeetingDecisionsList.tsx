/**
 * MeetingDecisionsList — chronological decision feed for a meeting.
 *
 * Iter 12 (IEP product loop) ships the read surface. Iter 13 layers
 * a write composer + realtime updates on top. Iter 14 reads from
 * the same feed when auto-drafting the PWN from the decision
 * stream.
 *
 * Visual language:
 *   - Each decision is a card with the author + timestamp on top
 *     and the body below.
 *   - Optional `topic` chip (e.g. "proposed action", "explanation",
 *     "other options") in mono before the body.
 *   - Empty state with a hint about who can add decisions.
 *
 * Pure presentational — no client-side state, no actions. Accepts
 * a displayNameOf lookup so the parent component (page) controls
 * how persona IDs resolve to display names (typically via
 * identityApi.listAvailablePersonas).
 */
import type { ReactNode } from "react";
import { LiveRelativeTime, PersonaChip } from "@plugin/ui";
import type { MeetingDecision } from "../apiRefs.js";

export interface MeetingDecisionsListProps {
  readonly decisions: readonly MeetingDecision[];
  readonly displayNameOf: (personId: string) => string;
  /** Optional empty-state message. */
  readonly emptyHint?: string;
}

export function MeetingDecisionsList(
  props: MeetingDecisionsListProps,
): ReactNode {
  const { decisions, displayNameOf, emptyHint } = props;

  if (decisions.length === 0) {
    return (
      <div
        data-decisions-empty
        className="rounded-md border px-4 py-4 text-sm"
        style={{
          borderColor: "var(--ui-hairline)",
          background: "var(--ui-canvas-soft)",
          color: "var(--ui-muted)",
        }}
      >
        {emptyHint ??
          "No decisions captured yet. The case manager (or any invited team member) can record decisions during the meeting."}
      </div>
    );
  }

  return (
    <ol
      data-decisions-list
      className="flex flex-col gap-2"
    >
      {decisions.map((d) => (
        <li
          key={d.id}
          data-decision-row
          data-decision-id={d.id}
          className="rounded-md border px-4 py-3"
          style={{
            borderColor: "var(--ui-hairline)",
            background: "var(--ui-surface)",
          }}
        >
          <div className="flex items-center gap-2">
            <PersonaChip
              id={d.authorPersonId}
              displayName={displayNameOf(d.authorPersonId)}
              size={24}
              compact
            />
            <LiveRelativeTime
              iso={d.createdAt}
              className="text-xs"
            />
            {d.topic !== null && (
              <span
                data-decision-topic
                className="ml-auto rounded px-1.5 py-0.5 text-label font-medium uppercase"
                style={{
                  background: "var(--ui-accent-soft)",
                  color: "var(--ui-accent)",
                  border: "1px solid var(--ui-accent-soft-border)",
                  fontFamily:
                    "var(--font-geist-mono), ui-monospace, monospace",
                  letterSpacing: "0.04em",
                }}
              >
                {d.topic}
              </span>
            )}
          </div>
          <p
            className="mt-1.5 whitespace-pre-line text-sm text-ink-soft"
            
          >
            {d.body}
          </p>
        </li>
      ))}
    </ol>
  );
}
