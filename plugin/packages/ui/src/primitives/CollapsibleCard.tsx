"use client";

/**
 * CollapsibleCard — stackable card with header + collapse chevron
 * (iter 78b).
 *
 * Modeled on Salesforce Health Cloud's Case-Detail left rail:
 * stacked cards (Case Detail, Member Details, Member Card) each
 * with a clickable header and a chevron that toggles visibility.
 * The Salesforce pattern lets users hide rarely-needed cards
 * while keeping primary ones expanded.
 *
 * Usage:
 *   <CollapsibleCard
 *     title="Student Detail"
 *     icon={<FileText />}
 *     defaultOpen
 *   >
 *     <FieldList items={[...]} />
 *   </CollapsibleCard>
 *
 * Uncontrolled: pass `defaultOpen`. Controlled: pass `open` +
 * `onOpenChange`.
 */
import { useState, type ReactNode } from "react";

export interface CollapsibleCardProps {
  readonly title: string;
  readonly icon?: ReactNode;
  /** Optional right-aligned slot in the header (count chip, action). */
  readonly headerRight?: ReactNode;
  readonly children: ReactNode;
  /** Uncontrolled initial state. Default true. */
  readonly defaultOpen?: boolean;
  /** Controlled state. */
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

export function CollapsibleCard(
  props: CollapsibleCardProps,
): React.ReactElement {
  const [internalOpen, setInternalOpen] = useState(
    props.defaultOpen ?? true,
  );
  const isControlled = props.open !== undefined;
  const open = isControlled ? (props.open as boolean) : internalOpen;
  const toggle = (): void => {
    if (isControlled) {
      props.onOpenChange?.(!open);
    } else {
      setInternalOpen((v) => !v);
    }
  };
  return (
    <div
      className="overflow-hidden border"
      style={{
        borderRadius: "var(--ui-radius-md)",
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-surface)",
      }}
      data-collapsible-card
      data-open={open ? "true" : "false"}
    >
      {/* iter 79n.1: split the toggle from headerRight so the
       *  consumer can put interactive elements (a Clear button,
       *  a count chip-link) into headerRight without nesting a
       *  <button> inside the toggle <button> (invalid HTML +
       *  hydration error). The toggle now covers icon + title +
       *  chevron; headerRight sits as a sibling on the right. */}
      <div
        className="flex w-full items-center gap-2 px-3 transition-colors hover:bg-[var(--ui-canvas-soft)]"
      >
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="flex flex-1 min-w-0 items-center gap-2 py-2 text-left"
        >
          {props.icon !== undefined && (
            <span
              aria-hidden
              className="inline-flex shrink-0 text-muted"
              
            >
              {props.icon}
            </span>
          )}
          <span
            className="flex-1 truncate font-medium"
            style={{
              color: "var(--ui-ink)",
              fontSize: "var(--ui-text-body)",
              lineHeight: "var(--ui-text-body-leading)",
            }}
          >
            {props.title}
          </span>
          <ChevronGlyph open={open} />
        </button>
        {props.headerRight !== undefined && (
          <span className="shrink-0 py-2">{props.headerRight}</span>
        )}
      </div>
      {open && (
        <div
          className="border-t px-3 py-2 border-hairline-soft"
          
        >
          {props.children}
        </div>
      )}
    </div>
  );
}

function ChevronGlyph({ open }: { open: boolean }): React.ReactElement {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 14 14"
      aria-hidden
      style={{
        color: "var(--ui-muted)",
        transition: "transform 150ms ease-out",
        transform: open ? "rotate(180deg)" : "rotate(0deg)",
      }}
    >
      <path
        d="M3.5 5l3.5 4 3.5-4"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
