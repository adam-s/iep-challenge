"use client";

/**
 * ProvenancePanel — list view of every leaf path in a merged config
 * with its winning layer source.
 *
 * Per D-0022 (form-engine inheritance collapses into Resolver),
 * this is the canonical "where did each field come from?" surface.
 * The meetings-config-admin's hierarchical PreviewPane affordance
 * reduces to this: pass in `merged.provenance`, render badges.
 *
 * The component is data-shape-only — it doesn't know about layer
 * names beyond what's in the map; doesn't render a "would inherit
 * from X" placeholder (that's a Tranche-5 enhancement when an
 * editor wants to show the not-yet-overridden value).
 */
import { parsePathKey } from "@plugin/core";
import type { ReactNode } from "react";
import { ProvenanceChip } from "./ProvenanceChip.js";
import type { ProvenanceMap } from "./types.js";

export interface ProvenancePanelProps {
  readonly provenance: ProvenanceMap;
  /**
   * Optional sort comparator over the (path, layer) entries. Default
   * sorts by path key ascending.
   */
  readonly sort?: (
    a: readonly [string, string],
    b: readonly [string, string],
  ) => number;
  /** Optional heading; defaults to "Provenance". */
  readonly title?: string;
}

const defaultSort = (
  a: readonly [string, string],
  b: readonly [string, string],
): number => a[0].localeCompare(b[0]);

export function ProvenancePanel(props: ProvenancePanelProps): ReactNode {
  const entries = [...props.provenance.entries()].sort(
    props.sort ?? defaultSort,
  );
  return (
    <section data-provenance-panel>
      <h3 className="text-sm font-semibold">{props.title ?? "Provenance"}</h3>
      <ul className="flex flex-col gap-1 text-sm mt-2">
        {entries.map(([path]) => (
          <li key={path} className="flex items-center gap-2">
            <code className="text-xs">{path}</code>
            <span>:</span>
            <ProvenanceChip
              path={parsePathKey(path)}
              provenance={props.provenance}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
