import {
  choiceConfigSchema,
  choiceValueSchema,
  type ChoiceConfig,
  type ChoiceValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Choice — single-select from a configurable list. Backs Setting,
 * Method, Function, Observer, Severity, Disability Category, and any
 * other categorical field.
 *
 * Threshold of 5 picked so 0–4 options render as pills (visible at a
 * glance, lower cognitive overhead) and 5+ collapse to a dropdown
 * (avoids a 2-3 row pill grid that fights with surrounding widgets).
 */

const PILL_THRESHOLD = 5;

const defaultConfig: ChoiceConfig = {
  label: "Choice",
  options: ["Option A", "Option B", "Option C"],
  placeholder: "— Pick —",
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
  padding: "8px 10px",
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
  config: ChoiceConfig;
  onChange: (c: ChoiceConfig) => void;
}) {
  function setOption(i: number, text: string) {
    const next = config.options.slice();
    next[i] = text;
    onChange({ ...config, options: next });
  }
  function addOption() {
    onChange({ ...config, options: [...config.options, ""] });
  }
  function removeOption(i: number) {
    onChange({
      ...config,
      options: config.options.filter((_, j) => j !== i),
    });
  }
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
        <span style={labelStyle}>Placeholder</span>
        <input
          value={config.placeholder ?? ""}
          onChange={(e) =>
            onChange({ ...config, placeholder: e.target.value || undefined })
          }
          style={inputStyle}
        />
      </label>
      <div>
        <span style={labelStyle}>Options ({config.options.length})</span>
        <div style={{ display: "grid", gap: 6 }}>
          {config.options.map((opt, i) => (
            <div
              key={i}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 32px",
                gap: 6,
                alignItems: "center",
              }}
            >
              <input
                value={opt}
                onChange={(e) => setOption(i, e.target.value)}
                placeholder={`Option ${i + 1}`}
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => removeOption(i)}
                aria-label={`Remove option ${i + 1}`}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--color-muted, #6b7280)",
                  cursor: "pointer",
                  fontSize: 16,
                }}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addOption}
            style={{
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px dashed var(--color-hairline, #e7e7ec)",
              background: "#fff",
              color: "var(--color-muted, #6b7280)",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            + Add option
          </button>
        </div>
      </div>
    </div>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: ChoiceConfig;
  value: ChoiceValue | undefined;
  onChange: (v: ChoiceValue) => void;
}) {
  const selected = value?.value ?? "";
  // PILL_THRESHOLD picks the breakpoint between pill row and dropdown.
  // Pills give "everything visible at a glance"; dropdown is for long
  // lists where pills would wrap into multiple rows and crowd the page.
  const usePills = config.options.length <= PILL_THRESHOLD;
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
      {usePills ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {config.options.map((opt) => {
            const on = selected === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onChange({ value: opt })}
                aria-pressed={on}
                style={{
                  padding: "10px 14px",
                  minHeight: 44,
                  borderRadius: 999,
                  border: on
                    ? "1px solid var(--color-data, #00a3d9)"
                    : "1px solid var(--color-hairline, #e7e7ec)",
                  background: on ? "var(--color-data, #00a3d9)" : "#fff",
                  color: on ? "#fff" : "var(--color-ink, #0f0f14)",
                  fontSize: 14,
                  fontWeight: on ? 500 : 400,
                  cursor: "pointer",
                  touchAction: "manipulation",
                  maxWidth: "100%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={opt}
              >
                {opt}
              </button>
            );
          })}
        </div>
      ) : (
        <select
          value={selected}
          onChange={(e) => onChange({ value: e.target.value })}
          style={{ ...inputStyle, height: 44 }}
        >
          <option value="">{config.placeholder ?? "— Pick —"}</option>
          {config.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export const choice: WidgetDefinition<ChoiceConfig, ChoiceValue> = {
  kind: "choice",
  label: "Choice",
  description: "Single-select from a list. Setting · Method · Observer · Function.",
  defaultConfig,
  configSchema: choiceConfigSchema,
  valueSchema: choiceValueSchema,
  Configure,
  Run,
};
