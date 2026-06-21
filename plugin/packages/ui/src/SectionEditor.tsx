"use client";

/**
 * SectionEditor — a config-section form with op-buffering, save
 * state, and a provenance panel.
 *
 * Wraps FormRenderer with the patterns the framework's admin pages
 * have already evolved (apps/host/app/admin/[section]/AdminFormClient.tsx):
 *   - buffer typed Ops as the user edits
 *   - optimistic local apply via @plugin/core's applyOp
 *   - save dispatches an applyOps server action (caller-injected)
 *   - status display (saving / saved / error)
 *   - ProvenancePanel showing where each field came from
 *
 * The component is presentation-only — the caller supplies the
 * applyOps function (typically a Next server action). That keeps
 * SectionEditor framework-agnostic at the file-server boundary.
 */
import { useCallback, useState, useTransition, type ReactNode } from "react";
import {
  applyOp,
  type FormDescriptor,
  type Op,
} from "@plugin/core";
import { FormRenderer } from "./FormRenderer.js";
import { ProvenancePanel } from "./ProvenancePanel.js";
import { Button } from "./primitives/Button.js";
import type { ProvenanceMap } from "./types.js";

export interface ApplyOpsResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly appliedAt?: string;
  readonly modifiedLayerCount?: number;
}

export interface SectionEditorProps {
  /** Section name (for header + data-attr). */
  readonly section: string;
  /** Form descriptor produced by describeForm(schema). */
  readonly descriptor: FormDescriptor;
  /** Merged value the form starts at. */
  readonly initialValue: unknown;
  /** Provenance map (path → layer id). Drives the bottom panel. */
  readonly provenance: ProvenanceMap;
  /** The layer ops are emitted against (e.g. "district"). */
  readonly layer: string;
  /** Server-action that persists buffered ops + revalidates. */
  readonly applyOps: (ops: readonly Op[]) => Promise<ApplyOpsResult>;
  /** Optional header label. Defaults to the section name. */
  readonly title?: string;
}

interface SaveState {
  readonly status: "idle" | "saving" | "saved" | "error";
  readonly message?: string;
}

export function SectionEditor(props: SectionEditorProps): ReactNode {
  const [bufferedOps, setBufferedOps] = useState<Op[]>([]);
  const [value, setValue] = useState<unknown>(props.initialValue);
  const [saveState, setSaveState] = useState<SaveState>({ status: "idle" });
  const [isPending, startTransition] = useTransition();

  const handleOp = useCallback((op: Op): void => {
    setBufferedOps((prev) => [...prev, op]);
    setValue((v: unknown) => {
      if (op.op === "set" || op.op === "unset") return applyOp(v, op);
      return v;
    });
  }, []);

  const handleSave = useCallback((): void => {
    if (bufferedOps.length === 0) return;
    const ops = bufferedOps;
    setSaveState({ status: "saving" });
    startTransition(async () => {
      const result = await props.applyOps(ops);
      if (result.ok) {
        setBufferedOps([]);
        const message =
          result.modifiedLayerCount !== undefined
            ? `${String(result.modifiedLayerCount)} layer(s) updated`
            : "saved";
        setSaveState({ status: "saved", message });
      } else {
        setSaveState({
          status: "error",
          message: result.error ?? "save failed",
        });
      }
    });
  }, [bufferedOps, props]);

  return (
    <div data-section-editor data-section={props.section}>
      <FormRenderer
        descriptor={props.descriptor}
        value={value}
        layer={props.layer}
        onOp={handleOp}
      />
      <hr style={{ margin: "1rem 0" }} />
      <div data-save-region>
        <Button
          onClick={handleSave}
          disabled={bufferedOps.length === 0}
          loading={isPending}
          data-action="save"
        >
          {`Save ${String(bufferedOps.length)} op(s)`}
        </Button>
        {saveState.status !== "idle" && (
          <span
            style={{ marginLeft: "0.5rem" }}
            data-save-status={saveState.status}
          >
            {saveState.status === "saved" &&
              `✓ ${saveState.message ?? "saved"}`}
            {saveState.status === "error" &&
              `✗ ${saveState.message ?? "save failed"}`}
            {saveState.status === "saving" && "saving…"}
          </span>
        )}
      </div>
      <hr style={{ margin: "1rem 0" }} />
      <ProvenancePanel provenance={props.provenance} />
      <hr style={{ margin: "1rem 0" }} />
      <details data-pending-ops>
        <summary>Pending ops ({bufferedOps.length})</summary>
        <pre style={{ background: "var(--ui-canvas-soft-2)", padding: "0.5rem" }}>
          {JSON.stringify(bufferedOps, null, 2)}
        </pre>
      </details>
    </div>
  );
}
