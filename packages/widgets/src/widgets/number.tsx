import {
  numberConfigSchema,
  numberValueSchema,
  type NumberConfig,
  type NumberValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Number with units — CBM probes (WCPM / errors per minute / digits
 * correct per minute), raw counts, age-equivalents, percentile ranks.
 *
 * Run UI: input on the left, unit suffix right-aligned, optional
 * benchmark tick rendered as a small marker below the input.
 */

const defaultConfig: NumberConfig = {
  label: "Score",
  unit: "",
  min: null,
  max: null,
  step: 1,
  benchmark: null,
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

const inputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "10px 12px",
  fontSize: 14,
  color: "var(--color-ink, #0f0f14)",
  background: "#fff",
  border: "1px solid var(--color-hairline, #e7e7ec)",
  borderRadius: 6,
  outline: "none",
};

function Configure({
  config,
  onChange,
}: {
  config: NumberConfig;
  onChange: (c: NumberConfig) => void;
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
        <span style={labelStyle}>Unit (optional)</span>
        <input
          value={config.unit ?? ""}
          onChange={(e) =>
            onChange({ ...config, unit: e.target.value || undefined })
          }
          placeholder="WCPM, %, errors/min, …"
          style={inputStyle}
        />
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <label>
          <span style={labelStyle}>Min</span>
          <input
            type="number"
            value={config.min ?? ""}
            onChange={(e) =>
              onChange({
                ...config,
                min: e.target.value === "" ? null : Number(e.target.value),
              })
            }
            style={inputStyle}
          />
        </label>
        <label>
          <span style={labelStyle}>Max</span>
          <input
            type="number"
            value={config.max ?? ""}
            onChange={(e) =>
              onChange({
                ...config,
                max: e.target.value === "" ? null : Number(e.target.value),
              })
            }
            style={inputStyle}
          />
        </label>
        <label>
          <span style={labelStyle}>Step</span>
          <input
            type="number"
            min={0.01}
            step={0.01}
            value={config.step}
            onChange={(e) =>
              onChange({
                ...config,
                step: Math.max(0.01, Number(e.target.value) || 1),
              })
            }
            style={inputStyle}
          />
        </label>
      </div>
      <label>
        <span style={labelStyle}>Benchmark (optional)</span>
        <input
          type="number"
          value={config.benchmark ?? ""}
          onChange={(e) =>
            onChange({
              ...config,
              benchmark: e.target.value === "" ? null : Number(e.target.value),
            })
          }
          placeholder="Target value — rendered as a marker"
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
  config: NumberConfig;
  value: NumberValue | undefined;
  onChange: (v: NumberValue) => void;
}) {
  const v = value?.value;
  const aboveBenchmark =
    config.benchmark !== null && v !== undefined && v >= config.benchmark;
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
        {config.unit ? (
          <span
            style={{
              color: "var(--color-muted, #6b7280)",
              fontWeight: 400,
              marginLeft: 6,
            }}
          >
            · {config.unit}
          </span>
        ) : null}
      </div>
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: 0,
        }}
      >
        <input
          type="number"
          inputMode="decimal"
          min={config.min ?? undefined}
          max={config.max ?? undefined}
          step={config.step}
          value={v ?? ""}
          onChange={(e) => {
            const n = e.target.value === "" ? null : Number(e.target.value);
            if (n === null || Number.isNaN(n)) return;
            onChange({ value: n });
          }}
          placeholder="—"
          style={{
            ...inputStyle,
            paddingRight: config.unit ? 56 : 12,
            fontSize: 22,
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            color: "var(--color-data, #00a3d9)",
            minHeight: 56,
          }}
        />
        {config.unit ? (
          <span
            style={{
              position: "absolute",
              right: 14,
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: 12,
              color: "var(--color-muted, #6b7280)",
              pointerEvents: "none",
            }}
          >
            {config.unit}
          </span>
        ) : null}
      </div>
      {config.benchmark !== null ? (
        <div
          style={{
            marginTop: 4,
            fontSize: 11,
            color: aboveBenchmark
              ? "var(--color-ok, #2f8f5e)"
              : "var(--color-muted, #6b7280)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          benchmark {config.benchmark}
          {config.unit ? ` ${config.unit}` : ""}
          {v !== undefined ? (aboveBenchmark ? " · met" : " · below") : ""}
        </div>
      ) : null}
    </div>
  );
}

export const numberWidget: WidgetDefinition<NumberConfig, NumberValue> = {
  kind: "number",
  label: "Number",
  description: "Numeric input with units. WCPM · errors/min · raw counts.",
  defaultConfig,
  configSchema: numberConfigSchema,
  valueSchema: numberValueSchema,
  Configure,
  Run,
};
