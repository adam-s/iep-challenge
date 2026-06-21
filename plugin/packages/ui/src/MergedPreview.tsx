"use client";

/**
 * MergedPreview — live preview of the would-be merged config given a
 * set of in-flight ops. Per design doc §11: as the admin types,
 * MergedPreview re-runs Mutator.preview(currentOps) and renders the
 * result alongside the form.
 *
 * Phase 4.5 ships:
 *   - useMergedPreview(ops, previewFn) — the hook that does the
 *     debounced preview call
 *   - MergedPreview — minimal component that renders the merged JSON
 *
 * Real-world admin UIs will wrap this with their own rendering (per-
 * section panels, diff highlights, etc.). The hook is the load-bearing
 * primitive; the component is convenience.
 */
import { useEffect, useState, type ReactNode } from "react";
import type { Op } from "@plugin/core";

/**
 * Minimal preview shape the hook expects back. Matches the Mutator's
 * PreviewResult subset MergedPreview cares about.
 */
export interface PreviewLike {
  readonly merged: { readonly value: unknown };
  readonly modifiedLayers: ReadonlyMap<string, unknown>;
}

export interface UseMergedPreviewOptions {
  /** Debounce window in ms. 0 = no debounce. Default: 150ms. */
  readonly debounceMs?: number;
}

export interface PreviewState {
  /** Latest successful preview result, or undefined before the first run. */
  readonly preview: PreviewLike | undefined;
  /** True while a preview() call is pending. */
  readonly pending: boolean;
  /** Last error from previewFn, or null. */
  readonly error: Error | null;
}

/**
 * Run a preview() function whenever `ops` changes. Debounces so the
 * Mutator isn't called on every keystroke.
 */
export function useMergedPreview(
  ops: readonly Op[],
  previewFn: (ops: readonly Op[]) => Promise<PreviewLike>,
  options: UseMergedPreviewOptions = {},
): PreviewState {
  const debounceMs = options.debounceMs ?? 150;
  const [state, setState] = useState<PreviewState>({
    preview: undefined,
    pending: false,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, pending: true }));
    const timer = setTimeout(() => {
      previewFn(ops)
        .then((preview) => {
          if (cancelled) return;
          setState({ preview, pending: false, error: null });
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setState({
            preview: undefined,
            pending: false,
            error: err instanceof Error ? err : new Error(String(err)),
          });
        });
    }, debounceMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // ops identity changes on every keystroke (new array) — that's
    // what drives the effect. previewFn should be stable (e.g.,
    // memoized in the parent).
  }, [ops, previewFn, debounceMs]);

  return state;
}

export interface MergedPreviewProps {
  readonly ops: readonly Op[];
  readonly previewFn: (ops: readonly Op[]) => Promise<PreviewLike>;
  readonly debounceMs?: number;
}

export function MergedPreview(props: MergedPreviewProps): ReactNode {
  const { ops, previewFn, debounceMs } = props;
  const { preview, pending, error } = useMergedPreview(
    ops,
    previewFn,
    debounceMs !== undefined ? { debounceMs } : {},
  );

  if (error !== null) {
    return (
      <div data-preview-state="error" role="alert">
        Preview failed: {error.message}
      </div>
    );
  }
  if (preview === undefined) {
    return (
      <div data-preview-state={pending ? "pending" : "idle"}>
        {pending ? "computing preview…" : "no preview yet"}
      </div>
    );
  }
  return (
    <div data-preview-state={pending ? "pending" : "ready"}>
      <pre data-merged-value>
        {JSON.stringify(preview.merged.value, null, 2)}
      </pre>
      {preview.modifiedLayers.size > 0 && (
        <div data-modified-layers>
          {preview.modifiedLayers.size} modified layer
          {preview.modifiedLayers.size === 1 ? "" : "s"}:{" "}
          {[...preview.modifiedLayers.keys()].join(", ")}
        </div>
      )}
    </div>
  );
}
