"use client";

/**
 * Default widget registry — minimal React components keyed by
 * FormDescriptor.kind.
 *
 * Every widget gets the same prop shape:
 *   value: T
 *   onChange: (next: T) => void
 *   descriptor: FormDescriptor (the slot's metadata)
 *
 * The FormRenderer (4.3) dispatches by descriptor.kind to pick the
 * right widget. Plugins may register custom widgets that take
 * precedence (4.x).
 */
import type { ChangeEvent, ReactNode } from "react";
import type { FormDescriptor } from "@plugin/core";

export interface WidgetProps<T> {
  readonly value: T;
  readonly onChange: (next: T) => void;
  readonly descriptor: FormDescriptor;
}

// ----------------------------------------------------------------------
// Scalar widgets
// ----------------------------------------------------------------------

const SCALAR_INPUT_CLASS =
  "rounded-md border px-3 py-1.5 text-sm outline-none focus:border-[var(--ui-accent)]";
const SCALAR_INPUT_STYLE: React.CSSProperties = {
  borderColor: "var(--ui-hairline)",
  background: "var(--ui-canvas-soft)",
  color: "var(--ui-ink)",
};

export function StringWidget({
  value,
  onChange,
  descriptor,
}: WidgetProps<string | undefined>): ReactNode {
  const handle = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    onChange(e.target.value);
  };
  if (descriptor.widget === "textarea") {
    return (
      <textarea
        data-widget="string"
        data-widget-style="textarea"
        value={value ?? ""}
        onChange={handle}
        aria-label={descriptor.label}
        rows={3}
        className={SCALAR_INPUT_CLASS}
        style={SCALAR_INPUT_STYLE}
      />
    );
  }
  return (
    <input
      data-widget="string"
      type="text"
      value={value ?? ""}
      onChange={handle}
      aria-label={descriptor.label}
      className={SCALAR_INPUT_CLASS}
      style={SCALAR_INPUT_STYLE}
    />
  );
}

export function NumberWidget({
  value,
  onChange,
  descriptor,
}: WidgetProps<number | undefined>): ReactNode {
  return (
    <input
      data-widget="number"
      type="number"
      value={value ?? ""}
      onChange={(e) => {
        const raw = e.target.value;
        onChange(raw === "" ? undefined : Number(raw));
      }}
      aria-label={descriptor.label}
      className={SCALAR_INPUT_CLASS}
      style={{ ...SCALAR_INPUT_STYLE, maxWidth: "12rem" }}
    />
  );
}

export function BooleanWidget({
  value,
  onChange,
  descriptor,
}: WidgetProps<boolean | undefined>): ReactNode {
  return (
    <input
      data-widget="boolean"
      type="checkbox"
      checked={value ?? false}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={descriptor.label}
      className="h-4 w-4"
      style={{ accentColor: "var(--ui-accent)" }}
    />
  );
}

export function EnumWidget({
  value,
  onChange,
  descriptor,
}: WidgetProps<string | undefined>): ReactNode {
  const options = descriptor.enumValues ?? [];
  return (
    <select
      data-widget="enum"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      aria-label={descriptor.label}
    >
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  );
}

// ----------------------------------------------------------------------
// KeyedListWidget — read-only summary: count + the identity values of
// each row. Full inline editor lands in a later iteration; today this
// reads from descriptor.identityField (defaulting to "id") so schemas
// that use a non-"id" identity field (e.g. routing's eventType) render
// the correct identity, not "undefined".
// ----------------------------------------------------------------------

interface KeyedListItem {
  [k: string]: unknown;
}

export function KeyedListWidget({
  value,
  descriptor,
}: WidgetProps<readonly KeyedListItem[] | undefined>): ReactNode {
  const items = value ?? [];
  const idField = descriptor.identityField ?? "id";
  return (
    <div
      data-widget="keyed-list"
      data-identity-field={idField}
      className="flex flex-col gap-2"
    >
      <div
        data-widget-meta="count"
        className="text-xs text-muted"
        
      >
        {items.length === 1 ? "1 item" : `${String(items.length)} items`}
      </div>
      {items.length > 0 && (
        <ul className="flex flex-col gap-1">
          {items.map((item, i) => {
            const identity = item[idField];
            const display =
              typeof identity === "string" && identity.length > 0
                ? identity
                : `[${String(i)}]`;
            return (
              <li
                key={display}
                data-item-id={display}
                className="font-mono text-xs text-ink"
                
              >
                <span className="text-subtle">
                  ·{" "}
                </span>
                {display}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// Default registry — maps descriptor.kind to a widget component
// ----------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyWidget = (props: WidgetProps<any>) => ReactNode;

export const defaultWidgets: Readonly<Record<string, AnyWidget>> = Object.freeze({
  string: StringWidget,
  number: NumberWidget,
  boolean: BooleanWidget,
  enum: EnumWidget,
  list: KeyedListWidget,
});
