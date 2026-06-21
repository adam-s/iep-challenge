/**
 * FacetList + FacetItem — left-rail multi-select filter list (iter 79a).
 *
 * Lives inside a CollapsibleCard on the left rail of ListWorkspace.
 * Each item is a checkbox + label + tabular count, with an optional
 * tone-colored dot for status-typed facets.
 */
import type { ReactNode } from "react";
import type { BadgeTone } from "./Badge.js";

export interface FacetListProps {
  readonly children: ReactNode;
}

export function FacetList(props: FacetListProps): ReactNode {
  return (
    <ul className="flex flex-col gap-1" data-facet-list>
      {props.children}
    </ul>
  );
}

export interface FacetItemProps {
  readonly label: string;
  readonly count: number;
  readonly checked: boolean;
  readonly onChange: () => void;
  /** Optional colored dot — pairs label with a semantic tone. */
  readonly tone?: BadgeTone;
}

export function FacetItem(props: FacetItemProps): ReactNode {
  return (
    <li>
      <label
        className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 transition-colors hover:bg-[var(--ui-canvas-soft)]"
        style={{ fontSize: "var(--ui-text-meta)" }}
      >
        <input
          type="checkbox"
          checked={props.checked}
          onChange={props.onChange}
          className="h-3.5 w-3.5 cursor-pointer"
          style={{ accentColor: "var(--ui-accent)" }}
        />
        {props.tone !== undefined && (
          <span
            aria-hidden
            className="inline-block shrink-0 rounded-full"
            style={{
              width: "var(--ui-status-dot-size)",
              height: "var(--ui-status-dot-size)",
              background: toneToColor(props.tone),
            }}
          />
        )}
        <span
          className="flex-1 truncate text-ink"
          
        >
          {props.label}
        </span>
        <span
          style={{
            color: "var(--ui-muted)",
            fontSize: "var(--ui-text-label)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {props.count}
        </span>
      </label>
    </li>
  );
}

function toneToColor(tone: BadgeTone): string {
  switch (tone) {
    case "success":
      return "var(--ui-success)";
    case "warn":
      return "var(--ui-warn)";
    case "danger":
      return "var(--ui-danger)";
    case "info":
    case "accent":
      return "var(--ui-accent)";
    case "neutral":
    default:
      return "var(--ui-muted)";
  }
}
