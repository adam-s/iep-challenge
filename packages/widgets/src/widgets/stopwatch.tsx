import { useEffect, useRef, useState } from "react";
import {
  stopwatchConfigSchema,
  stopwatchValueSchema,
  type StopwatchConfig,
  type StopwatchValue,
  type WidgetDefinition,
} from "../types.js";

const defaultConfig: StopwatchConfig = { label: "Duration" };

function Configure({
  config,
  onChange,
}: {
  config: StopwatchConfig;
  onChange: (c: StopwatchConfig) => void;
}) {
  return (
    <label style={{ display: "block" }}>
      <span
        style={{
          display: "block",
          fontSize: 11,
          fontWeight: 500,
          textTransform: "uppercase",
          letterSpacing: 0.8,
          color: "var(--shell-muted, #6b7280)",
          marginBottom: 4,
        }}
      >
        Label
      </span>
      <input
        value={config.label}
        onChange={(e) => onChange({ ...config, label: e.target.value })}
        style={{
          display: "block",
          width: "100%",
          boxSizing: "border-box",
          padding: "8px 10px",
          fontSize: 14,
          color: "var(--shell-ink, #0f0f14)",
          background: "#fff",
          border: "1px solid var(--shell-hairline, #e7e7ec)",
          borderRadius: 6,
          outline: "none",
        }}
      />
    </label>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: StopwatchConfig;
  value: StopwatchValue | undefined;
  onChange: (v: StopwatchValue) => void;
}) {
  const stored = value?.seconds ?? 0;
  const [running, setRunning] = useState(false);
  const [, setTick] = useState(0);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTick((t) => t + 1), 250);
    return () => clearInterval(id);
  }, [running]);

  const liveSeconds =
    running && startedAt.current !== null
      ? stored + Math.floor((Date.now() - startedAt.current) / 1000)
      : stored;

  const toggle = () => {
    if (running) {
      if (startedAt.current !== null) {
        const elapsed = Math.floor((Date.now() - startedAt.current) / 1000);
        onChange({ seconds: stored + elapsed });
      }
      startedAt.current = null;
      setRunning(false);
    } else {
      startedAt.current = Date.now();
      setRunning(true);
    }
  };

  const reset = () => {
    startedAt.current = null;
    setRunning(false);
    onChange({ seconds: 0 });
  };

  return (
    <div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: "var(--color-ink, #0f0f14)",
          lineHeight: 1.4,
          marginBottom: 8,
        }}
      >
        {config.label}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: "14px 16px",
          border: "1px solid var(--shell-hairline, #e7e7ec)",
          borderRadius: 8,
          background: "#fff",
        }}
      >
        <div
          style={{
            fontSize: 28,
            fontVariantNumeric: "tabular-nums",
            fontWeight: 600,
            color: "var(--shell-ink, #0f0f14)",
          }}
        >
          {formatDuration(liveSeconds)}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={toggle}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: running ? "#8a342a" : "var(--shell-accent, #5e6ad2)",
              color: "#fff",
              fontSize: 14,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            {running ? "Stop" : "Start"}
          </button>
          <button
            type="button"
            onClick={reset}
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid var(--shell-hairline, #e7e7ec)",
              background: "#fff",
              color: "var(--shell-ink, #0f0f14)",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

function formatDuration(total: number): string {
  const s = Math.max(0, Math.floor(total));
  const m = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, "0");
  if (m < 60) return `${m}:${ss}`;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  return `${h}:${mm}:${ss}`;
}

export const stopwatch: WidgetDefinition<StopwatchConfig, StopwatchValue> = {
  kind: "stopwatch",
  label: "Stopwatch",
  description: "Start/stop a timer. Stores elapsed seconds.",
  defaultConfig,
  configSchema: stopwatchConfigSchema,
  valueSchema: stopwatchValueSchema,
  Configure,
  Run,
};
