import {
  INTERVAL_METHODS,
  intervalConfigSchema,
  intervalValueSchema,
  type IntervalConfig,
  type IntervalMethod,
  type IntervalValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Texas SPED Support — Interval Recording (Feb 2025 rev).
 * Method: MTS (Momentary Time Sampling), WI (Whole Interval), PI (Partial Interval).
 * Default 10 intervals per TEA's printed form.
 */

const defaultConfig: IntervalConfig = {
  targetBehavior: "",
  method: "MTS",
  intervalCount: 10,
  observationMinutes: 10,
};

function makeDefaultValue(cells: number): IntervalValue {
  return { setting: "", cells: Array.from({ length: cells }, () => false) };
}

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

const METHOD_LABEL: Record<IntervalMethod, string> = {
  MTS: "Momentary (MTS)",
  WI: "Whole interval (WI)",
  PI: "Partial interval (PI)",
};

function Configure({
  config,
  onChange,
}: {
  config: IntervalConfig;
  onChange: (c: IntervalConfig) => void;
}) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Target behavior (measurable, observable)</span>
        <input
          value={config.targetBehavior}
          onChange={(e) =>
            onChange({ ...config, targetBehavior: e.target.value })
          }
          placeholder="e.g. Eye contact during instruction"
          style={inputStyle}
        />
      </label>
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Method</span>
        <select
          value={config.method}
          onChange={(e) =>
            onChange({ ...config, method: e.target.value as IntervalMethod })
          }
          style={inputStyle}
        >
          {INTERVAL_METHODS.map((m) => (
            <option key={m} value={m}>
              {METHOD_LABEL[m]}
            </option>
          ))}
        </select>
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label style={{ display: "block" }}>
          <span style={labelStyle}>Intervals</span>
          <input
            type="number"
            min={1}
            max={60}
            value={config.intervalCount}
            onChange={(e) =>
              onChange({
                ...config,
                intervalCount: Math.max(1, Math.min(60, Number(e.target.value) || 10)),
              })
            }
            style={inputStyle}
          />
        </label>
        <label style={{ display: "block" }}>
          <span style={labelStyle}>Observation (min)</span>
          <input
            type="number"
            min={1}
            value={config.observationMinutes}
            onChange={(e) =>
              onChange({
                ...config,
                observationMinutes: Math.max(1, Number(e.target.value) || 10),
              })
            }
            style={inputStyle}
          />
        </label>
      </div>
    </div>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: IntervalConfig;
  value: IntervalValue | undefined;
  onChange: (v: IntervalValue) => void;
}) {
  const N = config.intervalCount;
  const initial = value ?? makeDefaultValue(N);
  // Normalize cells length if config changed since last capture.
  const cells =
    initial.cells.length === N
      ? initial.cells
      : Array.from({ length: N }, (_, i) => initial.cells[i] ?? false);
  const v: IntervalValue = { ...initial, cells };

  function toggle(i: number) {
    const next = cells.slice();
    next[i] = !next[i];
    onChange({ ...v, cells: next });
  }

  const observed = cells.filter(Boolean).length;
  const intervalSeconds = Math.round(
    (config.observationMinutes * 60) / config.intervalCount,
  );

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
          Target: {config.targetBehavior} · {METHOD_LABEL[config.method]} ·{" "}
          {config.intervalCount} intervals × {intervalSeconds}s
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
        <span style={labelStyle}>Intervals (mark + or −)</span>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${Math.min(N, 10)}, minmax(0, 1fr))`,
            gap: 6,
          }}
        >
          {cells.map((on, i) => (
            <button
              key={i}
              type="button"
              onClick={() => toggle(i)}
              aria-label={`Interval ${i + 1}: ${on ? "observed" : "not observed"}`}
              style={{
                aspectRatio: "1 / 1",
                borderRadius: 6,
                border: "1px solid var(--shell-hairline, #e7e7ec)",
                background: on
                  ? "var(--shell-accent, #5e6ad2)"
                  : "#fff",
                color: on ? "#fff" : "var(--shell-ink, #0f0f14)",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                touchAction: "manipulation",
              }}
            >
              {on ? "+" : i + 1}
            </button>
          ))}
        </div>
        <div
          style={{
            marginTop: 6,
            fontSize: 12,
            color: "var(--shell-muted, #6b7280)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {observed} / {N} observed (
          {N === 0 ? 0 : Math.round((observed / N) * 100)}%)
        </div>
      </div>
    </div>
  );
}

export const interval: WidgetDefinition<IntervalConfig, IntervalValue> = {
  kind: "interval",
  label: "Interval (TEA)",
  description: "Texas interval recording — MTS / WI / PI with N-cell grid.",
  defaultConfig,
  configSchema: intervalConfigSchema,
  valueSchema: intervalValueSchema,
  Configure,
  Run,
};
