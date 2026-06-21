/**
 * FieldList — dense label/value rows for the workspace profile (iter 76).
 *
 * Modeled on the Salesforce Health Cloud patient-detail middle
 * column: ~12 fields visible at once, tiny all-caps labels above
 * each value, hairline separators between rows. No bordered cards,
 * no extra spacing — pure data density.
 *
 *   MRN
 *   25AF-A5WGZN-O5T
 *
 *   ADDRESS
 *   1234 Example Way
 *   San Francisco, CA 94105
 *
 *   PREFERRED COMMUNICATION
 *   Cell | (510) 555-1234
 *
 * Pure visual primitive. Caller supplies a list of { label, value }.
 * Value can be a string OR a ReactNode (chips, links, lists, etc.).
 */
import type { ReactNode } from "react";

export interface FieldListItem {
  readonly label: string;
  readonly value: ReactNode;
  /** When true, the row spans full width with no compact treatment.
   *  Use for long values (addresses, medication lists, etc.). */
  readonly emphasis?: boolean;
}

export interface FieldListProps {
  readonly items: readonly FieldListItem[];
  /** Compact density gives smaller vertical spacing; default. */
  readonly density?: "compact" | "comfortable";
}

export function FieldList(props: FieldListProps): ReactNode {
  const density = props.density ?? "compact";
  const rowPad = density === "compact" ? "py-2" : "py-3";
  return (
    <dl className="flex flex-col">
      {props.items.map((item, idx) => (
        <div
          key={`${item.label}-${String(idx)}`}
          className={rowPad}
          style={{
            borderTop:
              idx === 0
                ? undefined
                : "1px solid var(--ui-hairline-soft)",
          }}
        >
          <dt
            className="font-medium uppercase"
            style={{
              color: "var(--ui-muted)",
              fontSize: "var(--ui-text-micro)",
              letterSpacing: "0.06em",
              lineHeight: "var(--ui-text-micro-leading)",
            }}
          >
            {item.label}
          </dt>
          <dd
            className="mt-0.5"
            style={{
              color: "var(--ui-ink)",
              fontSize: "var(--ui-text-meta)",
              lineHeight: 1.4,
            }}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
