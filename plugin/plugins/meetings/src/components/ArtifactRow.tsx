/**
 * ArtifactRow — the unified visual expression for every
 * "compliance artifact instance" rendered inside the meeting
 * compliance page. Lifts the prior shapes of PwnSection /
 * ConsentSection / SafeguardsSection / SignaturesSection into
 * a single anatomy so the four sections read as one family
 * rather than four siblings with different parents.
 *
 * Anatomy:
 *
 *   ┌────────────────────────────────────────────────────────┐
 *   │ [STATUS BADGE] Title                            [Actions] │
 *   │                Meta line · subtle                          │
 *   ├────────────────────────────────────────────────────────┤
 *   │ Body (optional — field list, decision details, etc.)     │
 *   └────────────────────────────────────────────────────────┘
 *
 * Pure render. Each section computes its own status/title/meta
 * and supplies its own action buttons + optional body. The shape
 * is what's shared, not the content.
 */
import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "@plugin/ui";

export interface ArtifactRowProps {
  /** Required: status badge color + label (e.g., "Sent" / "Granted"
   *  / "Awaiting acknowledgement"). Tone drives color. */
  readonly statusTone: BadgeTone;
  readonly statusLabel: string;
  /** Primary line — what this artifact IS (e.g., "Initial evaluation
   *  consent", "Prior Written Notice", "Sam Davies — Special ed
   *  teacher"). */
  readonly title: ReactNode;
  /** Secondary line — who/when (e.g., "Drafted by cm1 · 2 days ago"). */
  readonly meta?: ReactNode;
  /** Right-aligned action affordances (Sign, Acknowledge, Send,
   *  etc.). Pass a button cluster. */
  readonly actions?: ReactNode;
  /** Optional body below the header line — field lists, decision
   *  details, dissent context, etc. Separated by a top border. */
  readonly body?: ReactNode;
  /** Optional muted footer note (parent-facing explanation, etc.). */
  readonly footnote?: ReactNode;
  /** Data attributes for journey-script probes. */
  readonly dataAttrs?: Record<string, string>;
}

export function ArtifactRow(props: ArtifactRowProps): ReactNode {
  return (
    <li
      className="flex flex-col gap-3 rounded-md border bg-surface px-4 py-3"
      style={{ borderColor: "var(--ui-hairline)" }}
      {...props.dataAttrs}
    >
      <div className="flex flex-wrap items-start gap-3">
        <Badge tone={props.statusTone} appearance="subtle" size="md">
          {props.statusLabel}
        </Badge>
        <div className="min-w-0 flex-1">
          <div className="text-body font-medium text-ink">{props.title}</div>
          {props.meta !== undefined && (
            <div className="mt-0.5 text-meta text-muted">{props.meta}</div>
          )}
        </div>
        {props.actions !== undefined && (
          <div className="flex shrink-0 flex-wrap gap-2">{props.actions}</div>
        )}
      </div>
      {props.body !== undefined && (
        <div
          className="border-t pt-3"
          style={{ borderColor: "var(--ui-hairline-soft)" }}
        >
          {props.body}
        </div>
      )}
      {props.footnote !== undefined && (
        <div className="text-meta text-muted">{props.footnote}</div>
      )}
    </li>
  );
}

/**
 * ArtifactList — the wrapper that hosts ArtifactRows.
 * Always renders as a <ul>; supplies the gap spacing. Use the
 * EmptyArtifactList when the list is empty.
 */
export function ArtifactList(props: {
  readonly children: ReactNode;
  readonly dataAttrs?: Record<string, string>;
}): ReactNode {
  return (
    <ul className="flex flex-col gap-3" {...props.dataAttrs}>
      {props.children}
    </ul>
  );
}

/**
 * EmptyArtifactList — empty-state for a compliance section.
 * Outlook-pattern: informational, explains WHY and WHAT to do.
 */
export function EmptyArtifactList(props: {
  readonly icon?: ReactNode;
  readonly title: string;
  readonly body?: string;
}): ReactNode {
  return (
    <div
      className="flex flex-col items-center gap-2 rounded-md border border-dashed px-4 py-8 text-center"
      style={{ borderColor: "var(--ui-hairline)" }}
    >
      {props.icon !== undefined && (
        <span className="text-muted" aria-hidden>
          {props.icon}
        </span>
      )}
      <div className="text-body font-medium text-ink">{props.title}</div>
      {props.body !== undefined && (
        <div className="text-meta text-muted">{props.body}</div>
      )}
    </div>
  );
}

/**
 * SectionFooter — the "View full [PWN/Consent/...] register →"
 * link that anchors a meeting-scoped compliance section to the
 * lifetime register on /students/:id.
 */
export function SectionFooter(props: {
  readonly children: ReactNode;
}): ReactNode {
  return (
    <div className="flex justify-end pt-1 text-meta">{props.children}</div>
  );
}
