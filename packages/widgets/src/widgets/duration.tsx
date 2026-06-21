import { useEffect, useRef, useState } from "react";
import {
  durationConfigSchema,
  durationValueSchema,
  type DurationConfig,
  type DurationValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Texas SPED Support — Duration Recording (Feb 2025 rev).
 * Captures one session row's worth of episodes (start/end pairs).
 * Total minutes is computed in the reports view, not stored.
 */

const defaultConfig: DurationConfig = { targetBehavior: "" };
const defaultValue: DurationValue = { setting: "", episodes: [] };

const labelStyle = {
  display: "block" as const,
  fontSize: 11,
  fontWeight: 500,
  textTransform: "uppercase" as const,
  letterSpacing: 0.8,
  color: "var(--shell-muted, #6b7280)",
  marginBottom: 4,
};

const inputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "8px 10px",
  fontSize: 14,
  color: "var(--shell-ink, #0f0f14)",
  background: "#fff",
  border: "1px solid var(--shell-hairline, #e7e7ec)",
  borderRadius: 6,
  outline: "none",
};

function Configure({
  config,
  onChange,
}: {
  config: DurationConfig;
  onChange: (c: DurationConfig) => void;
}) {
  return (
    <label style={{ display: "block" }}>
      <span style={labelStyle}>Target behavior (measurable, observable)</span>
      <input
        value={config.targetBehavior}
        onChange={(e) =>
          onChange({ ...config, targetBehavior: e.target.value })
        }
        placeholder="e.g. On-task engagement"
        style={inputStyle}
      />
    </label>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: DurationConfig;
  value: DurationValue | undefined;
  onChange: (v: DurationValue) => void;
}) {
  const v = value ?? defaultValue;
  const [activeStart, setActiveStart] = useState<number | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (activeStart === null) return;
    const id = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(id);
  }, [activeStart]);

  function startEpisode() {
    setActiveStart(Date.now());
  }
  function stopEpisode() {
    if (activeStart === null) return;
    const end = Date.now();
    onChange({
      ...v,
      episodes: [
        ...v.episodes,
        { startedAt: new Date(activeStart).toISOString(), endedAt: new Date(end).toISOString() },
      ],
    });
    setActiveStart(null);
  }
  function removeEpisode(i: number) {
    onChange({ ...v, episodes: v.episodes.filter((_, j) => j !== i) });
  }

  const totalSeconds = v.episodes.reduce((sum, e) => {
    const a = new Date(e.startedAt).getTime();
    const b = new Date(e.endedAt).getTime();
    return Number.isFinite(a) && Number.isFinite(b) && b > a
      ? sum + Math.round((b - a) / 1000)
      : sum;
  }, 0);
  const liveExtra =
    activeStart !== null ? Math.floor((Date.now() - activeStart) / 1000) : 0;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {config.targetBehavior ? (
        <div
          style={{
            fontSize: 13,
            color: "var(--shell-muted, #6b7280)",
            fontStyle: "italic",
          }}
        >
          Target: {config.targetBehavior}
        </div>
      ) : null}
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Setting / activity</span>
        <input
          value={v.setting}
          onChange={(e) => onChange({ ...v, setting: e.target.value })}
          placeholder="Classroom, lunch, ..."
          style={inputStyle}
        />
      </label>
      <div>
        <span style={labelStyle}>Episodes ({v.episodes.length})</span>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "12px 16px",
            border: "1px solid var(--shell-hairline, #e7e7ec)",
            borderRadius: 8,
            background: "#fff",
          }}
        >
          <button
            type="button"
            onClick={activeStart === null ? startEpisode : stopEpisode}
            style={{
              flex: 1,
              padding: "16px 12px",
              borderRadius: 8,
              border: "none",
              background:
                activeStart === null
                  ? "var(--shell-accent, #5e6ad2)"
                  : "#8a342a",
              color: "#fff",
              fontSize: 16,
              fontWeight: 500,
              cursor: "pointer",
              touchAction: "manipulation",
            }}
          >
            {activeStart === null ? "Start episode" : "Stop episode"}
          </button>
          <div
            style={{
              minWidth: 80,
              fontVariantNumeric: "tabular-nums",
              fontSize: 22,
              fontWeight: 600,
              textAlign: "right",
              color: "var(--shell-ink, #0f0f14)",
            }}
          >
            {formatDuration(totalSeconds + liveExtra)}
          </div>
        </div>
      </div>
      {v.episodes.length > 0 ? (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
          {v.episodes.map((e, i) => (
            <li
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "8px 12px",
                fontSize: 13,
                fontVariantNumeric: "tabular-nums",
                border: "1px solid var(--shell-hairline, #e7e7ec)",
                borderRadius: 6,
                background: "#fff",
                color: "var(--shell-ink, #0f0f14)",
              }}
            >
              <span style={{ color: "var(--shell-muted, #6b7280)" }}>#{i + 1}</span>
              <span style={{ flex: 1 }}>
                {formatTime(e.startedAt)} → {formatTime(e.endedAt)}
              </span>
              <span>
                {formatDuration(
                  Math.max(
                    0,
                    Math.round(
                      (new Date(e.endedAt).getTime() -
                        new Date(e.startedAt).getTime()) /
                        1000,
                    ),
                  ),
                )}
              </span>
              <button
                type="button"
                onClick={() => removeEpisode(i)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--shell-muted, #6b7280)",
                  cursor: "pointer",
                  fontSize: 14,
                }}
                aria-label="Remove episode"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Notes</span>
        <textarea
          rows={2}
          value={v.notes ?? ""}
          onChange={(e) => onChange({ ...v, notes: e.target.value })}
          style={{ ...inputStyle, resize: "vertical" }}
        />
      </label>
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

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export const duration: WidgetDefinition<DurationConfig, DurationValue> = {
  kind: "duration",
  label: "Duration (TEA)",
  description: "Texas duration recording — start/end episodes, total minutes.",
  defaultConfig,
  configSchema: durationConfigSchema,
  valueSchema: durationValueSchema,
  Configure,
  Run,
};
