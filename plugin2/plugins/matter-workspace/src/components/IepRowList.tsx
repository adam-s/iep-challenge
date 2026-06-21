"use client";

// IepRowList — generic add/remove driver for the IEP composer's
// structured-array sections (goals / services / accommodations).
//
// Owns ONE piece of state: which row ids exist right now. Field
// values are uncontrolled (defaultValue + DOM); on submit, the
// outer <form> picks up whatever the user typed via FormData. The
// shim then iterates by `<prefix>-id` and pulls the per-field
// inputs, so adding a row just adds inputs and removing strips
// them.
//
// The fields the renderer cares about are declared via the
// `fields` prop — one entry per editable column — so a new
// section type doesn't require a new component, just a new prop
// bundle in the composer page.
//
// Removal is destructive (no inline confirm yet). A future slice
// can add a soft-delete pattern if real users remove the wrong
// row in practice; for now, the cost of an undo round-trip is
// acceptable for a draft-state composer.

import { useState, type ReactNode } from "react";
import { Eyebrow } from "@plugin/ui";

export interface IepRowFieldDef {
  readonly key: string;
  readonly label: string;
  readonly kind: "prose" | "number";
}

export interface IepRowListProps {
  readonly prefix: "goal" | "service" | "accommodation";
  readonly sectionSingular: string;
  // Typed as readonly unknown[] so callers can pass any of the
  // typed §300.320 array shapes (IepGoal, IepService,
  // IepAccommodation) without an index-signature coercion. The
  // component reads each entry as Record<string, unknown> via
  // an internal cast — every consumer already shipped these
  // arrays via @plugin/document profile blobs (JSON) so the
  // loosening is honest.
  readonly initial: readonly unknown[];
  readonly fields: readonly IepRowFieldDef[];
  // Stable required-field key for each row (e.g. "text" for
  // goals / accommodations, "type" for services). The validator
  // throws if it's blank, so the UI never lets a row be saved
  // without it set — handled here by required={true} on that
  // textarea.
  readonly requiredKey: string;
}

interface InternalRow {
  readonly id: string;
  readonly source: "existing" | "new";
  readonly initial: Readonly<Record<string, unknown>>;
}

function newRowId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function IepRowList(props: IepRowListProps): ReactNode {
  const [rows, setRows] = useState<readonly InternalRow[]>(() =>
    props.initial.map((raw) => {
      const r = (raw ?? {}) as Readonly<Record<string, unknown>>;
      const id = typeof r["id"] === "string" ? r["id"] : newRowId(props.prefix);
      return { id, source: "existing" as const, initial: r };
    }),
  );

  const onAdd = (): void => {
    const id = newRowId(props.prefix);
    setRows([...rows, { id, source: "new", initial: { id } }]);
  };

  const onRemove = (id: string): void => {
    setRows(rows.filter((r) => r.id !== id));
  };

  return (
    <div data-component="iep-row-list" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {rows.length === 0 ? (
        <div
          style={{
            padding: "10px 14px",
            border: "1px dashed var(--ui-hairline)",
            borderRadius: 6,
            fontSize: 13,
            color: "var(--ui-muted)",
            fontStyle: "italic",
          }}
        >
          No {props.sectionSingular} rows yet.
        </div>
      ) : (
        rows.map((row, idx) => (
          <RowFieldset
            key={row.id}
            prefix={props.prefix}
            row={row}
            index={idx}
            sectionSingular={props.sectionSingular}
            fields={props.fields}
            requiredKey={props.requiredKey}
            onRemove={() => onRemove(row.id)}
          />
        ))
      )}
      <div>
        <button
          type="button"
          onClick={onAdd}
          data-component="iep-row-list-add"
          style={{
            padding: "6px 12px",
            borderRadius: 6,
            border: "1px solid var(--ui-hairline)",
            background: "var(--ui-canvas-soft)",
            color: "var(--ui-ink)",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          + Add {props.sectionSingular}
        </button>
      </div>
    </div>
  );
}

function RowFieldset(props: {
  readonly prefix: string;
  readonly row: InternalRow;
  readonly index: number;
  readonly sectionSingular: string;
  readonly fields: readonly IepRowFieldDef[];
  readonly requiredKey: string;
  readonly onRemove: () => void;
}): ReactNode {
  const { row } = props;
  return (
    <fieldset
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "12px 14px",
        border: "1px solid var(--ui-hairline-soft)",
        borderRadius: 6,
        margin: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <legend style={{ padding: "0 6px" }}>
          <Eyebrow tone="subtle" as="span">
            {capitalize(props.sectionSingular)} {String(props.index + 1)}
            {row.source === "new" ? " · new" : ""}
          </Eyebrow>
        </legend>
        <button
          type="button"
          onClick={props.onRemove}
          aria-label={`Remove ${props.sectionSingular} ${String(props.index + 1)}`}
          data-component="iep-row-list-remove"
          style={{
            padding: "4px 10px",
            borderRadius: 6,
            border: "1px solid var(--ui-hairline)",
            background: "transparent",
            color: "var(--ui-muted)",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Remove
        </button>
      </div>
      <input type="hidden" name={`${props.prefix}-id`} value={row.id} />
      {props.fields.map((f) => (
        <Field
          key={f.key}
          name={`${props.prefix}-${row.id}-${f.key}`}
          label={f.label}
          kind={f.kind}
          required={f.key === props.requiredKey}
          defaultValue={pickDefault(row.initial, f.key)}
        />
      ))}
    </fieldset>
  );
}

function Field(props: {
  readonly name: string;
  readonly label: string;
  readonly kind: "prose" | "number";
  readonly required: boolean;
  readonly defaultValue: string;
}): ReactNode {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span
        style={{
          fontSize: 12,
          color: "var(--ui-meta)",
        }}
      >
        {props.label}
        {props.required ? " *" : ""}
      </span>
      {props.kind === "number" ? (
        <input
          name={props.name}
          type="number"
          data-component="iep-row-list-field"
          required={props.required}
          defaultValue={props.defaultValue}
          style={{
            width: 120,
            padding: "8px 12px",
            border: "1px solid var(--ui-hairline)",
            borderRadius: 6,
            font: "inherit",
            lineHeight: 1.5,
            background: "var(--ui-canvas)",
            color: "var(--ui-ink)",
          }}
        />
      ) : (
        <textarea
          name={props.name}
          data-component="iep-row-list-field"
          required={props.required}
          defaultValue={props.defaultValue}
          rows={3}
          style={{
            width: "100%",
            padding: "8px 12px",
            border: "1px solid var(--ui-hairline)",
            borderRadius: 6,
            font: "inherit",
            lineHeight: 1.5,
            resize: "vertical",
            background: "var(--ui-canvas)",
            color: "var(--ui-ink)",
          }}
        />
      )}
    </label>
  );
}

function pickDefault(
  source: Readonly<Record<string, unknown>>,
  key: string,
): string {
  const v = source[key];
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return "";
}

function capitalize(s: string): string {
  return s.length === 0 ? s : s[0]!.toUpperCase() + s.slice(1);
}
