import { useEffect, useRef, useState } from "react";
import {
  latencyConfigSchema,
  latencyValueSchema,
  type LatencyConfig,
  type LatencyValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Latency — time from prompt → response start. ABA latency recording.
 *
 * Run UI is a 3-state machine:
 *   idle      → big primary button "Prompt given"
 *   waiting   → ticking elapsed + secondary button "Response started"
 *   captured  → big seconds display + small Reset
 *
 * Fitts' law: the first tap (prompt given) is huge; subsequent taps
 * shrink because the teacher's hand is already in the area.
 */

const defaultConfig: LatencyConfig = {
  label: "Latency",
  promptLabel: "Prompt given",
  responseLabel: "Response started",
};

const inputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "8px 10px",
  fontSize: 14,
  color: "var(--color-ink, #0f0f14)",
  background: "#fff",
  border: "1px solid var(--color-hairline, #e7e7ec)",
  borderRadius: 6,
  outline: "none",
};

const labelStyle = {
  display: "block" as const,
  fontSize: 11,
  fontWeight: 500,
  textTransform: "uppercase" as const,
  letterSpacing: 0.8,
  color: "var(--color-muted, #6b7280)",
  marginBottom: 4,
};

function Configure({
  config,
  onChange,
}: {
  config: LatencyConfig;
  onChange: (c: LatencyConfig) => void;
}) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <label>
        <span style={labelStyle}>Label</span>
        <input
          value={config.label}
          onChange={(e) => onChange({ ...config, label: e.target.value })}
          style={inputStyle}
        />
      </label>
      <label>
        <span style={labelStyle}>Prompt button label</span>
        <input
          value={config.promptLabel ?? ""}
          onChange={(e) =>
            onChange({ ...config, promptLabel: e.target.value || undefined })
          }
          placeholder="Prompt given"
          style={inputStyle}
        />
      </label>
      <label>
        <span style={labelStyle}>Response button label</span>
        <input
          value={config.responseLabel ?? ""}
          onChange={(e) =>
            onChange({ ...config, responseLabel: e.target.value || undefined })
          }
          placeholder="Response started"
          style={inputStyle}
        />
      </label>
    </div>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: LatencyConfig;
  value: LatencyValue | undefined;
  onChange: (v: LatencyValue) => void;
}) {
  const startedAt = useRef<number | null>(null);
  const [phase, setPhase] = useState<"idle" | "waiting" | "captured">(
    value !== undefined ? "captured" : "idle",
  );
  const [, setTick] = useState(0);

  useEffect(() => {
    if (phase !== "waiting") return;
    const id = setInterval(() => setTick((t) => t + 1), 250);
    return () => clearInterval(id);
  }, [phase]);

  function onPrompt() {
    startedAt.current = Date.now();
    setPhase("waiting");
  }
  function onResponse() {
    if (startedAt.current === null) return;
    const elapsed = (Date.now() - startedAt.current) / 1000;
    onChange({ seconds: elapsed });
    setPhase("captured");
  }
  function onReset() {
    startedAt.current = null;
    setPhase("idle");
    onChange({ seconds: 0 });
  }

  const liveSeconds =
    phase === "waiting" && startedAt.current !== null
      ? (Date.now() - startedAt.current) / 1000
      : null;

  return (
    <div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: "var(--color-ink, #0f0f14)",
          lineHeight: 1.4,
          marginBottom: 12,
        }}
      >
        {config.label}
      </div>
      {phase === "idle" ? (
        <button
          type="button"
          onClick={onPrompt}
          style={{
            width: "100%",
            minHeight: 96,
            borderRadius: 12,
            border: "none",
            background: "var(--color-data, #00a3d9)",
            color: "#fff",
            fontSize: 22,
            fontWeight: 600,
            cursor: "pointer",
            touchAction: "manipulation",
          }}
        >
          {config.promptLabel ?? "Prompt given"}
        </button>
      ) : null}
      {phase === "waiting" ? (
        <div style={{ display: "grid", gap: 12 }}>
          <div
            style={{
              padding: "16px 20px",
              borderRadius: 12,
              border: "1px solid var(--color-hairline, #e7e7ec)",
              background: "color-mix(in srgb, var(--color-data) 6%, #fff)",
              display: "flex",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <span style={labelStyle}>Waiting…</span>
            <span
              style={{
                fontVariantNumeric: "tabular-nums",
                fontSize: 28,
                fontWeight: 600,
                color: "var(--color-data, #00a3d9)",
              }}
            >
              {formatSeconds(liveSeconds ?? 0)}
            </span>
          </div>
          <button
            type="button"
            onClick={onResponse}
            style={{
              width: "100%",
              minHeight: 72,
              borderRadius: 12,
              border: "none",
              background: "var(--color-ok, #2f8f5e)",
              color: "#fff",
              fontSize: 18,
              fontWeight: 600,
              cursor: "pointer",
              touchAction: "manipulation",
            }}
          >
            {config.responseLabel ?? "Response started"}
          </button>
        </div>
      ) : null}
      {phase === "captured" ? (
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 12,
            padding: "16px 20px",
            border: "1px solid var(--color-hairline, #e7e7ec)",
            borderRadius: 12,
            background: "#fff",
          }}
        >
          <div>
            <div style={labelStyle}>Captured latency</div>
            <div
              style={{
                fontSize: 36,
                fontWeight: 600,
                color: "var(--color-data, #00a3d9)",
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
                marginTop: 4,
              }}
            >
              {formatSeconds(value?.seconds ?? 0)}
            </div>
          </div>
          <button
            type="button"
            onClick={onReset}
            style={{
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px solid var(--color-hairline, #e7e7ec)",
              background: "#fff",
              color: "var(--color-muted, #6b7280)",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
        </div>
      ) : null}
    </div>
  );
}

function formatSeconds(s: number) {
  const total = Math.floor(s);
  const m = Math.floor(total / 60);
  const ss = String(total % 60).padStart(2, "0");
  const decimal = s % 1 > 0 ? `.${Math.floor((s % 1) * 10)}` : "";
  return `${m}:${ss}${decimal}`;
}

export const latency: WidgetDefinition<LatencyConfig, LatencyValue> = {
  kind: "latency",
  label: "Latency",
  description: "Prompt → response delay. ABA latency recording.",
  defaultConfig,
  configSchema: latencyConfigSchema,
  valueSchema: latencyValueSchema,
  Configure,
  Run,
};
