/**
 * MailRow — single-shape mail-list row (iter 79s, rebuilt from
 * scratch after a consistency failure).
 *
 *   avatar │ sender ……………………………………………… timestamp
 *          │ subject ……………………………………… trailing ●
 *          │ preview ……………………………………………………
 *
 * The structure is FIXED at three text rows regardless of state.
 * State-driven content (action chip, broadcast tag, unread dot)
 * all renders in ONE slot on the subject line; nothing ever drops
 * to a fourth row. That guarantees every row in the list has the
 * same total height + same vertical rhythm — a read broadcast and
 * an unread thread reply look like the same primitive.
 *
 * The ONLY visual delta between read and unread is the dot fill
 * on line 2 (transparent → accent). Subject font-weight + color
 * are identical between states; lines 1 (sender + time) and 3
 * (preview) are also identical. Every row in any tab renders as
 * the same primitive, distinguished only by the dot.
 *
 * Trailing badge: when present, sits on the subject line BEFORE
 * the dot. When the row is unread AND has a trailing badge, both
 * render (chip + dot). When the row is read with a trailing badge,
 * just the chip. Never spans a separate row.
 */
import type { ReactNode } from "react";
import { Link } from "../Link.js";

export interface MailRowProps {
  readonly href: string;
  readonly senderName: string;
  readonly senderInitials?: string;
  readonly subject: string;
  readonly preview?: string;
  readonly timestamp: string;
  readonly unread?: boolean;
  readonly selected?: boolean;
  readonly hasAttachment?: boolean;
  /**
   * Inline trailing badge on the subject line (action hint,
   * audience tag, etc). Sits BEFORE the unread dot, on line 2 —
   * never breaks to a separate row.
   */
  readonly trailing?: ReactNode;
  readonly testId?: string;
}

export function MailRow(props: MailRowProps): ReactNode {
  const unread = props.unread === true;
  const selected = props.selected === true;
  const initials =
    props.senderInitials ??
    props.senderName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase();
  return (
    <Link
      href={props.href}
      data-mail-row="true"
      data-unread={unread ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      {...(props.testId !== undefined ? { "data-testid": props.testId } : {})}
      className="relative block px-4 py-3 no-underline transition-colors hover:bg-[color:var(--ui-canvas-soft-2)]"
      style={{
        background: selected ? "var(--ui-canvas-soft-2)" : undefined,
        borderBottom: "1px solid var(--ui-hairline-soft)",
        color: "var(--ui-ink)",
      }}
    >
      {selected && (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-[3px] bg-accent"
          
        />
      )}
      <div className="flex items-start gap-3">
        {/* Avatar — identical between states. */}
        <span
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-medium"
          style={{
            background: "var(--ui-accent-soft)",
            color: "var(--ui-accent-strong)",
          }}
        >
          {initials}
        </span>

        <div className="min-w-0 flex-1">
          {/* Line 1 — sender + timestamp. Identical for read +
              unread, identical regardless of trailing content. */}
          <div className="flex items-baseline justify-between gap-2">
            <span
              className="truncate"
              style={{
                fontWeight: 500,
                fontSize: "var(--ui-text-body)",
                lineHeight: "var(--ui-text-body-leading)",
                color: "var(--ui-ink)",
              }}
            >
              {props.senderName}
            </span>
            <span
              className="shrink-0 tabular-nums"
              style={{
                fontSize: "var(--ui-text-meta)",
                color: "var(--ui-muted)",
                fontWeight: 400,
              }}
            >
              {props.timestamp}
            </span>
          </div>

          {/* Line 2 — subject + (paperclip) + (trailing badge) +
              (unread dot). Every state-driven element lives here;
              nothing breaks to a new row. */}
          <div className="mt-0.5 flex items-center gap-1.5">
            <span
              className="min-w-0 flex-1 truncate"
              style={{
                fontWeight: 500,
                fontSize: "var(--ui-text-body)",
                lineHeight: "var(--ui-text-body-leading)",
                color: "var(--ui-ink)",
              }}
            >
              {props.subject}
            </span>
            {props.hasAttachment === true && (
              <span
                aria-label="Has attachment"
                title="Has attachment"
                className="shrink-0"
                style={{
                  fontSize: "var(--ui-text-meta)",
                  color: "var(--ui-muted)",
                }}
              >
                📎
              </span>
            )}
            {props.trailing !== undefined && (
              <span className="shrink-0">{props.trailing}</span>
            )}
            <span
              className="inline-block shrink-0 rounded-full"
              aria-label={unread ? "Unread" : undefined}
              style={{
                width: "var(--ui-status-dot-size)",
                height: "var(--ui-status-dot-size)",
                background: unread ? "var(--ui-accent)" : "transparent",
              }}
            />
          </div>

          {/* Line 3 — preview, always present even when empty so
              the row height is identical for every state. */}
          <p
            className="mt-0.5 truncate"
            style={{
              fontSize: "var(--ui-text-meta)",
              lineHeight: "var(--ui-text-meta-leading)",
              color: "var(--ui-muted)",
              minHeight: "var(--ui-text-meta-leading)",
            }}
          >
            {props.preview ?? " "}
          </p>
        </div>
      </div>
    </Link>
  );
}
