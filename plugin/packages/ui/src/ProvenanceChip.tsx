"use client";

/**
 * ProvenanceChip — visual badge showing which layer wrote a value.
 *
 * Per design doc §11: every field in the admin UI gets a chip
 * indicating provenance ("from federal / state / district"). Clicking
 * the chip triggers an override-at-this-layer intent — the admin
 * picks the layer they want to write to.
 *
 * Phase 4.4 ships the minimal component: shows the layer name as a
 * <button>. onOverride fires when clicked. Visual polish (colors,
 * tooltip, layer hierarchy badge) is a later concern.
 */
import type { ReactNode } from "react";
import type { Path, ProvenanceMap } from "./types.js";

export interface ProvenanceChipProps {
  /** The path whose provenance we're showing (e.g. ["gates", 0, "severity"]). */
  readonly path: Path;
  /** The merged result's provenance map (from Resolver). */
  readonly provenance: ProvenanceMap;
  /** Called when the user clicks the chip to override at a layer. */
  readonly onOverride?: (currentLayer: string | undefined) => void;
  /** Optional label shown in place of (or before) the layer name. */
  readonly label?: string;
}

export function ProvenanceChip(props: ProvenanceChipProps): ReactNode {
  const { path, provenance, onOverride, label } = props;
  const key = formatPathKey(path);
  const layer = provenance.get(key);
  const display = layer ?? "(unset)";
  return (
    <button
      type="button"
      data-provenance-chip
      data-path={key}
      data-layer={layer ?? ""}
      aria-label={`provenance for ${key}`}
      onClick={() => onOverride?.(layer)}
    >
      {label !== undefined ? `${label}: ` : ""}
      {display}
    </button>
  );
}

function formatPathKey(path: Path): string {
  if (path.length === 0) return "(root)";
  return path
    .map((seg) => (typeof seg === "number" ? `[${seg}]` : `.${seg}`))
    .join("");
}
