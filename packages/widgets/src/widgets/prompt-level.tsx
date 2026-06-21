import {
  promptLevelConfigSchema,
  promptLevelValueSchema,
  type PromptLevelConfig,
  type PromptLevelValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Standalone prompt-level pick. The same hierarchy is embedded in
 * Trial-by-Trial and Task Analysis widgets, but this widget lets a
 * teacher capture a prompt-level for any single response (e.g., a
 * one-off probe).
 *
 * Two hierarchy options:
 *   5-letter (TEA Task Analysis):  I / V / G / M / P
 *   6-letter (Trial-by-Trial):     I / V / G / M / Pp / Pf
 */

const FIVE: Array<{ code: string; key: string; name: string }> = [
  { code: "I", key: "independent", name: "Independent" },
  { code: "V", key: "verbal", name: "Verbal" },
  { code: "G", key: "gestural", name: "Gestural" },
  { code: "M", key: "model", name: "Model" },
  { code: "P", key: "physical", name: "Physical" },
];

const SIX: Array<{ code: string; key: string; name: string }> = [
  { code: "I", key: "independent", name: "Independent" },
  { code: "V", key: "verbal", name: "Verbal" },
  { code: "G", key: "gestural", name: "Gestural" },
  { code: "M", key: "model", name: "Model" },
  { code: "Pp", key: "partial_physical", name: "Partial physical" },
  { code: "Pf", key: "full_physical", name: "Full physical" },
];

const defaultConfig: PromptLevelConfig = {
  label: "Prompt level",
  hierarchy: "5-letter",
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
  config: PromptLevelConfig;
  onChange: (c: PromptLevelConfig) => void;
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
        <span style={labelStyle}>Hierarchy</span>
        <select
          value={config.hierarchy}
          onChange={(e) =>
            onChange({
              ...config,
              hierarchy: e.target.value as "5-letter" | "6-letter",
            })
          }
          style={inputStyle}
        >
          <option value="5-letter">5-letter (Task Analysis)</option>
          <option value="6-letter">6-letter (Trial-by-Trial)</option>
        </select>
      </label>
    </div>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: PromptLevelConfig;
  value: PromptLevelValue | undefined;
  onChange: (v: PromptLevelValue) => void;
}) {
  const levels = config.hierarchy === "6-letter" ? SIX : FIVE;
  const selected = value?.level;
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
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {levels.map((lv) => {
          const on = selected === lv.key;
          return (
            <button
              key={lv.key}
              type="button"
              onClick={() => onChange({ level: lv.key })}
              aria-pressed={on}
              title={lv.name}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 48,
                minHeight: 48,
                padding: "8px 10px",
                borderRadius: 8,
                border: on
                  ? "1px solid var(--color-data, #00a3d9)"
                  : "1px solid var(--color-hairline, #e7e7ec)",
                background: on ? "var(--color-data, #00a3d9)" : "#fff",
                color: on ? "#fff" : "var(--color-ink, #0f0f14)",
                fontSize: 16,
                fontWeight: 600,
                cursor: "pointer",
                touchAction: "manipulation",
              }}
            >
              {lv.code}
            </button>
          );
        })}
      </div>
      <div
        style={{
          marginTop: 6,
          fontSize: 11,
          color: "var(--color-muted, #6b7280)",
        }}
      >
        {levels.map((lv, i) => (
          <span key={lv.key}>
            {i > 0 ? " · " : ""}
            <span style={{ fontWeight: 600 }}>{lv.code}</span> {lv.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export const promptLevel: WidgetDefinition<PromptLevelConfig, PromptLevelValue> = {
  kind: "prompt-level",
  label: "Prompt level",
  description: "Pick I/V/G/M/P (5-letter) or I/V/G/M/Pp/Pf (6-letter).",
  defaultConfig,
  configSchema: promptLevelConfigSchema,
  valueSchema: promptLevelValueSchema,
  Configure,
  Run,
};
