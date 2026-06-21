"use client";

import { useCallback, useState, useTransition } from "react";
import { applyOp, parsePathKey, type FormDescriptor, type Op } from "@plugin/core";
import { Button, Card, FormRenderer, ProvenanceChip } from "@plugin/ui";
import { applyOpsAction, runServerAction } from "../../app/actions";

interface AdminFormClientProps {
  readonly section: string;
  readonly descriptor: FormDescriptor;
  readonly initialValue: unknown;
  readonly provenance: ReadonlyArray<readonly [string, string]>;
  /** Qualified names of server actions this plugin contributes. */
  readonly serverActionNames: readonly string[];
}

interface SaveState {
  readonly status: "idle" | "saving" | "saved" | "error";
  readonly message?: string;
}

interface ActionResultDisplay {
  readonly status: "ok" | "error";
  readonly message: string;
}

export function AdminFormClient(props: AdminFormClientProps): React.ReactElement {
  const { section, descriptor, initialValue, provenance, serverActionNames } = props;
  const [bufferedOps, setBufferedOps] = useState<Op[]>([]);
  const [value, setValue] = useState<unknown>(initialValue);
  const [saveState, setSaveState] = useState<SaveState>({ status: "idle" });
  const [isPending, startTransition] = useTransition();
  const [actionResults, setActionResults] = useState<
    Record<string, ActionResultDisplay>
  >({});
  const provenanceMap = new Map(provenance);

  const handleRunAction = useCallback((qualified: string): void => {
    const input = inferActionInputForSection(section, qualified, value);
    startTransition(async () => {
      const result = await runServerAction(qualified, input);
      setActionResults((prev) => ({
        ...prev,
        [qualified]: result.ok
          ? { status: "ok", message: JSON.stringify(result.value) }
          : { status: "error", message: result.error },
      }));
    });
  }, [section, value]);

  const handleOp = useCallback((op: Op): void => {
    setBufferedOps((prev) => [...prev, op]);
    setValue((v: unknown) => applyLocalOp(v, op));
  }, []);

  const handleSave = useCallback((): void => {
    if (bufferedOps.length === 0) return;
    const ops = bufferedOps;
    setSaveState({ status: "saving" });
    startTransition(async () => {
      const result = await applyOpsAction(ops);
      if (result.ok) {
        setBufferedOps([]);
        setSaveState({
          status: "saved",
          message: `${String(result.modifiedLayerCount)} layer(s) updated at ${result.appliedAt}`,
        });
      } else {
        setSaveState({ status: "error", message: result.error });
      }
    });
  }, [bufferedOps]);

  return (
    <div className="flex flex-col gap-6">
      <Card as="section" className="p-4">
        <FormRenderer
          descriptor={descriptor}
          value={value}
          layer="district"
          onOp={handleOp}
        />
      </Card>

      <Card
        as="section"
        className="flex items-center gap-3 px-4 py-3"
        data-save-region
      >
        <Button
          onClick={handleSave}
          disabled={bufferedOps.length === 0}
          loading={isPending}
          data-action="save"
        >
          {bufferedOps.length === 0
            ? "No pending changes"
            : `Save ${String(bufferedOps.length)} change${bufferedOps.length === 1 ? "" : "s"}`}
        </Button>
        {saveState.status !== "idle" && (
          <span
            data-save-status={saveState.status}
            className="text-xs"
            style={{
              color:
                saveState.status === "error"
                  ? "var(--ui-warn)"
                  : "var(--ui-muted)",
            }}
          >
            {saveState.status === "saved" &&
              `✓ ${saveState.message ?? "saved"}`}
            {saveState.status === "error" &&
              `✗ ${saveState.message ?? "save failed"}`}
            {saveState.status === "saving" && "saving…"}
          </span>
        )}
      </Card>

      {serverActionNames.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2
            className="text-label font-medium uppercase tracking-eyebrow text-muted"
            
          >
            Server actions
          </h2>
          <ul className="flex flex-col gap-2" data-server-actions>
            {serverActionNames.map((qualified) => {
              const result = actionResults[qualified];
              return (
                <Card
                  as="li"
                  key={qualified}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      handleRunAction(qualified);
                    }}
                    disabled={isPending}
                    data-action="server-action"
                    data-server-action-name={qualified}
                  >
                    Run
                  </Button>
                  <code
                    className="text-xs text-data"
                    
                  >
                    {qualified}
                  </code>
                  {result !== undefined && (
                    <span
                      data-action-result={result.status}
                      className="ml-auto truncate text-xs"
                      style={{
                        color:
                          result.status === "ok"
                            ? "var(--ui-muted)"
                            : "var(--ui-warn)",
                      }}
                    >
                      {result.status === "ok"
                        ? `✓ ${result.message}`
                        : `✗ ${result.message}`}
                    </span>
                  )}
                </Card>
              );
            })}
          </ul>
        </section>
      )}

      {provenanceMap.size > 0 && (
        <section className="flex flex-col gap-2">
          <h2
            className="text-label font-medium uppercase tracking-eyebrow text-muted"
            
          >
            Provenance
          </h2>
          <Card
            as="ul"
            className="flex flex-col gap-1 px-4 py-3"
          >
            {[...provenanceMap.entries()]
              .sort((a, b) => a[0].localeCompare(b[0]))
              .map(([path]) => (
                <li
                  key={path}
                  className="flex items-center gap-3 text-xs"
                >
                  <code className="text-ink">
                    {path.startsWith(".") ? path.slice(1) : path}
                  </code>
                  <ProvenanceChip
                    path={parsePathKey(path)}
                    provenance={provenanceMap}
                  />
                </li>
              ))}
          </Card>
        </section>
      )}

      {bufferedOps.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2
            className="text-label font-medium uppercase tracking-eyebrow text-muted"
            
          >
            Pending ops ({bufferedOps.length})
          </h2>
          <Card
            as="pre"
            className="overflow-auto px-3 py-2 font-mono text-xs"
            style={{
              color: "var(--ui-data)",
              background: "var(--ui-canvas-soft)",
            }}
          >
            {JSON.stringify(bufferedOps, null, 2)}
          </Card>
        </section>
      )}
      <div style={{ display: "none" }}>section: {section}</div>
    </div>
  );
}

function applyLocalOp(value: unknown, op: Op): unknown {
  // Optimistic preview for set/unset uses the same applyOp the
  // server-side Mutator runs. list.* ops are deferred to the server
  // round-trip — the buffered op count still updates so the user
  // sees the pending change.
  if (op.op === "set" || op.op === "unset") return applyOp(value, op);
  return value;
}

/**
 * Phase 7.1 placeholder: pick a reasonable example input for the
 * common server actions. Phase 8 will replace this with per-action
 * input forms derived from action input schemas.
 */
function inferActionInputForSection(
  section: string,
  qualified: string,
  value: unknown,
): unknown {
  if (qualified === "example.recordAck" && section === "gates") {
    const first =
      Array.isArray(value) && value.length > 0
        ? (value[0] as { id?: unknown }).id
        : undefined;
    return { gateId: typeof first === "string" ? first : "OBL-007", note: "ack from admin UI" };
  }
  if (qualified === "audiences.sendBroadcast" && section === "audiences") {
    const firstActive =
      Array.isArray(value) &&
      (value as Array<{ id?: unknown; active?: unknown }>).find(
        (a) => a.active === true && typeof a.id === "string",
      );
    const audienceId =
      firstActive !== undefined
        ? (firstActive as { id: string }).id
        : Array.isArray(value) && value.length > 0
          ? ((value[0] as { id?: unknown }).id as string | undefined) ?? "everyone"
          : "everyone";
    return {
      audienceId,
      body: "Hello from the admin UI — Phase 8 broadcast.",
    };
  }
  return {};
}
