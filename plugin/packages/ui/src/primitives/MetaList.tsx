/**
 * MetaList — inline key/value chain.
 *
 * Iter 59. Replaces the hand-rolled `.join(" · ")` patterns that
 * surface meta strings throughout the codebase
 * ("Grade 8 · Spanish · FIE Dec 28, 2024",
 *  "Sent May 18 · Acknowledged May 19",
 *  "Audience: parents · 3 unread"). Single primitive. Single
 * separator. Single muted-color decision.
 *
 * Items can be passed as plain strings (rendered as-is) or as
 * `{ label?, value }` objects (rendered as `label: value` when
 * `label` is present). Mixed shapes in one items array are fine.
 *
 * Slots:
 *   items     — the chain. Required.
 *   separator — defaults to " · " (middle dot with surrounding spaces).
 *
 * Size:
 *   sm (default) — meta size (var(--ui-text-meta))
 *   xs           — micro size (var(--ui-text-micro))
 */
import type { CSSProperties, ReactNode } from "react";

export type MetaListItem = string | { label?: string; value: string };
export type MetaListSize = "xs" | "sm";

export interface MetaListProps {
  readonly items: ReadonlyArray<MetaListItem>;
  readonly separator?: string;
  readonly size?: MetaListSize;
  readonly className?: string;
}

const SIZE_STYLE: Record<MetaListSize, CSSProperties> = {
  xs: {
    fontSize: "var(--ui-text-micro)",
    lineHeight: "var(--ui-text-micro-leading)",
  },
  sm: {
    fontSize: "var(--ui-text-meta)",
    lineHeight: "var(--ui-text-meta-leading)",
  },
};

function renderItem(item: MetaListItem): ReactNode {
  if (typeof item === "string") return item;
  if (item.label === undefined || item.label === "") return item.value;
  return (
    <>
      <span className="text-subtle">{item.label}:</span>{" "}
      {item.value}
    </>
  );
}

export function MetaList(props: MetaListProps): ReactNode {
  const separator = props.separator ?? " · ";
  const size = props.size ?? "sm";
  const style: CSSProperties = {
    ...SIZE_STYLE[size],
    color: "var(--ui-muted)",
  };
  // Filter out empty items so callers can ?? chain without producing
  // "x · ·" runs.
  const items = props.items.filter((it) => {
    if (typeof it === "string") return it !== "";
    return it.value !== "";
  });
  return (
    <span
      data-meta-list
      className={props.className ?? ""}
      style={style}
    >
      {items.map((item, i) => (
        <span key={i} data-meta-item>
          {renderItem(item)}
          {i < items.length - 1 && (
            <span aria-hidden className="text-subtle">
              {separator}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
