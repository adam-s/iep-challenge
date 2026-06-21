"use client";

/**
 * FormRenderer — walks a FormDescriptor tree, renders each node via
 * the widget registry, emits typed Ops on changes.
 *
 * Per design doc §11 admin UI:
 *   - The form is generated from the schema's descriptor (data, not
 *     hand-written components).
 *   - Edits produce Op objects, NOT full value replacement. Plugin
 *     authors (or the host's Mutator) buffer the ops and apply them
 *     atomically via Mutator.apply.
 *
 * Phase 4.3: object + scalar leaves work. KeyedList edit-inline lands
 * in 4.x when more list-op widget UX is needed; for now the list
 * widget is read-only.
 */

import type { ReactNode } from "react";
import type { FormDescriptor, Op, Path } from "@plugin/core";
import { defaultWidgets, type AnyWidget } from "./widgets/index.js";

export interface FormRendererProps {
  readonly descriptor: FormDescriptor;
  readonly value: unknown;
  /** Which layer ops target. */
  readonly layer: string;
  /** Called with one Op per edit. */
  readonly onOp: (op: Op) => void;
  /** Path prefix (for recursive renders). */
  readonly path?: Path;
  /** Custom widget registry; falls back to defaultWidgets. */
  readonly widgets?: Readonly<Record<string, AnyWidget>>;
}

export function FormRenderer(props: FormRendererProps): ReactNode {
  const { descriptor, value, layer, onOp, path = [], widgets } = props;
  const reg = widgets ?? defaultWidgets;

  if (descriptor.kind === "object") {
    return (
      <fieldset
        data-renderer="object"
        data-path={pathKey(path)}
        className="flex flex-col gap-3 border-0 p-0"
      >
        {descriptor.label !== undefined && (
          <legend
            className="mb-1 text-label font-medium uppercase tracking-eyebrow text-muted"
            
          >
            {descriptor.label}
          </legend>
        )}
        {Object.entries(descriptor.fields ?? {}).map(([key, childDesc]) => {
          const childValue = readField(value, key);
          const childPath: Path = [...path, key];
          // Show a visible label for scalar fields; nested objects/
          // lists keep their own label heading.
          const childLabel =
            childDesc.kind === "object" || childDesc.kind === "list"
              ? undefined
              : (childDesc.label ?? key);
          return (
            <label
              key={key}
              className="flex flex-col gap-1"
              data-field={key}
            >
              {childLabel !== undefined && (
                <span
                  className="text-xs font-medium text-ink"
                  
                >
                  {childLabel}
                </span>
              )}
              {widgets === undefined ? (
                <FormRenderer
                  descriptor={childDesc}
                  value={childValue}
                  layer={layer}
                  onOp={onOp}
                  path={childPath}
                />
              ) : (
                <FormRenderer
                  descriptor={childDesc}
                  value={childValue}
                  layer={layer}
                  onOp={onOp}
                  path={childPath}
                  widgets={widgets}
                />
              )}
            </label>
          );
        })}
      </fieldset>
    );
  }

  // Leaf or list — pick a widget from the registry by kind.
  const Widget = reg[descriptor.kind];
  if (Widget === undefined) {
    return (
      <div data-renderer="missing-widget" data-kind={descriptor.kind}>
        no widget registered for kind &quot;{descriptor.kind}&quot;
      </div>
    );
  }
  return (
    <Widget
      value={value}
      descriptor={descriptor}
      onChange={(next: unknown) => {
        // Phase 4.3: every scalar/list change emits a `set` op.
        // List-specific ops (add/update/remove/reorder) come when the
        // KeyedListWidget grows an inline editor (later iteration).
        onOp({ op: "set", layer, path, value: next });
      }}
    />
  );
}

function readField(value: unknown, key: string): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) return undefined;
  return (value as Record<string, unknown>)[key];
}

function pathKey(path: Path): string {
  if (path.length === 0) return "(root)";
  return path
    .map((seg) => (typeof seg === "number" ? `[${seg}]` : `.${seg}`))
    .join("");
}
