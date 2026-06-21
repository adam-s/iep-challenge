import {
  textNoteConfigSchema,
  textNoteValueSchema,
  type TextNoteConfig,
  type TextNoteValue,
  type WidgetDefinition,
} from "../types.js";

const defaultConfig: TextNoteConfig = {
  label: "Note",
  placeholder: "",
  rows: 3,
};

const fieldInputStyle = {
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

const fieldLabelStyle = {
  display: "block" as const,
  fontSize: 11,
  fontWeight: 500,
  textTransform: "uppercase" as const,
  letterSpacing: 0.8,
  color: "var(--shell-muted, #6b7280)",
  marginBottom: 4,
};

function Configure({
  config,
  onChange,
}: {
  config: TextNoteConfig;
  onChange: (c: TextNoteConfig) => void;
}) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <label style={{ display: "block" }}>
        <span style={fieldLabelStyle}>Label</span>
        <input
          value={config.label}
          onChange={(e) => onChange({ ...config, label: e.target.value })}
          style={fieldInputStyle}
        />
      </label>
      <label style={{ display: "block" }}>
        <span style={fieldLabelStyle}>Placeholder</span>
        <input
          value={config.placeholder}
          onChange={(e) =>
            onChange({ ...config, placeholder: e.target.value })
          }
          style={fieldInputStyle}
        />
      </label>
      <label style={{ display: "block" }}>
        <span style={fieldLabelStyle}>Rows</span>
        <input
          type="number"
          min={1}
          max={20}
          value={config.rows}
          onChange={(e) =>
            onChange({
              ...config,
              rows: Math.max(1, Math.min(20, Number(e.target.value) || 3)),
            })
          }
          style={fieldInputStyle}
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
  config: TextNoteConfig;
  value: TextNoteValue | undefined;
  onChange: (v: TextNoteValue) => void;
}) {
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
      <textarea
        rows={config.rows}
        placeholder={config.placeholder}
        value={value?.text ?? ""}
        onChange={(e) => onChange({ text: e.target.value })}
        style={{
          display: "block",
          width: "100%",
          boxSizing: "border-box",
          padding: "10px 12px",
          fontSize: 14,
          lineHeight: 1.5,
          color: "var(--shell-ink, #0f0f14)",
          background: "#fff",
          border: "1px solid var(--shell-hairline, #e7e7ec)",
          borderRadius: 8,
          outline: "none",
          resize: "vertical",
        }}
      />
    </div>
  );
}

export const textNote: WidgetDefinition<TextNoteConfig, TextNoteValue> = {
  kind: "text-note",
  label: "Text note",
  description: "Free-text observation. Stores a string.",
  defaultConfig,
  configSchema: textNoteConfigSchema,
  valueSchema: textNoteValueSchema,
  Configure,
  Run,
};
