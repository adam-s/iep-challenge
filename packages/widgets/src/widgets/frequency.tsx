import {
  frequencyConfigSchema,
  frequencyValueSchema,
  type FrequencyConfig,
  type FrequencyValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Texas SPED Support — Frequency Recording (Feb 2025 rev).
 * Captures one session row: setting, observation length, tally count.
 * Date/time is `capturedAt` on the result; not stored in value.
 */

const defaultConfig: FrequencyConfig = {
  targetBehavior: "",
};

const defaultValue: FrequencyValue = {
  setting: "",
  observationMinutes: 30,
  count: 0,
};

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
  config: FrequencyConfig;
  onChange: (c: FrequencyConfig) => void;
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
          placeholder="e.g. Raises hand before speaking"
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
  config: FrequencyConfig;
  value: FrequencyValue | undefined;
  onChange: (v: FrequencyValue) => void;
}) {
  const v = value ?? defaultValue;
  const set = (patch: Partial<FrequencyValue>) =>
    onChange({ ...v, ...patch });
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
      <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 12 }}>
        <label style={{ display: "block" }}>
          <span style={labelStyle}>Setting / activity</span>
          <input
            value={v.setting}
            onChange={(e) => set({ setting: e.target.value })}
            placeholder="Classroom, lunch, ..."
            style={inputStyle}
          />
        </label>
        <label style={{ display: "block" }}>
          <span style={labelStyle}>Length (min)</span>
          <input
            type="number"
            min={1}
            value={v.observationMinutes}
            onChange={(e) =>
              set({ observationMinutes: Math.max(0, Number(e.target.value) || 0) })
            }
            style={inputStyle}
          />
        </label>
      </div>
      <div>
        <span style={labelStyle}>Tally</span>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "12px 16px",
            border: "1px solid var(--shell-hairline, #e7e7ec)",
            borderRadius: 8,
            background: "#fff",
          }}
        >
          <button
            type="button"
            onClick={() => set({ count: v.count + 1 })}
            style={{
              flex: 1,
              padding: "16px 12px",
              borderRadius: 8,
              border: "none",
              background: "var(--shell-accent, #5e6ad2)",
              color: "#fff",
              fontSize: 16,
              fontWeight: 500,
              cursor: "pointer",
              touchAction: "manipulation",
            }}
          >
            + Tally
          </button>
          <button
            type="button"
            onClick={() => set({ count: Math.max(0, v.count - 1) })}
            style={{
              padding: "12px 16px",
              borderRadius: 8,
              border: "1px solid var(--shell-hairline, #e7e7ec)",
              background: "#fff",
              color: "var(--shell-ink, #0f0f14)",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            −
          </button>
          <div
            style={{
              minWidth: 64,
              fontVariantNumeric: "tabular-nums",
              fontSize: 28,
              fontWeight: 600,
              textAlign: "right",
              color: "var(--shell-ink, #0f0f14)",
            }}
          >
            {v.count}
          </div>
        </div>
        {v.observationMinutes > 0 ? (
          <div
            style={{
              marginTop: 4,
              fontSize: 12,
              color: "var(--shell-muted, #6b7280)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            Rate: {(v.count / v.observationMinutes).toFixed(2)} / min
          </div>
        ) : null}
      </div>
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Notes</span>
        <textarea
          rows={2}
          value={v.notes ?? ""}
          onChange={(e) => set({ notes: e.target.value })}
          style={{ ...inputStyle, resize: "vertical" }}
        />
      </label>
    </div>
  );
}

export const frequency: WidgetDefinition<FrequencyConfig, FrequencyValue> = {
  kind: "frequency",
  label: "Frequency (TEA)",
  description: "Texas frequency recording — tally per observation session.",
  defaultConfig,
  configSchema: frequencyConfigSchema,
  valueSchema: frequencyValueSchema,
  Configure,
  Run,
};
