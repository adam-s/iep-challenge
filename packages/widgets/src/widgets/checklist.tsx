import {
  checklistConfigSchema,
  checklistValueSchema,
  type ChecklistConfig,
  type ChecklistValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Checklist — multi-select from a list. Backs multi-antecedent tagging,
 * mastered-items check, observed-conditions, "which of these applies."
 */

const defaultConfig: ChecklistConfig = {
  label: "Checklist",
  options: ["Item A", "Item B", "Item C"],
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
  config: ChecklistConfig;
  onChange: (c: ChecklistConfig) => void;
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
    onChange({ ...config, options: config.options.filter((_, j) => j !== i) });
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
                placeholder={`Item ${i + 1}`}
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => removeOption(i)}
                aria-label={`Remove item ${i + 1}`}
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
            + Add item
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
  config: ChecklistConfig;
  value: ChecklistValue | undefined;
  onChange: (v: ChecklistValue) => void;
}) {
  const selected = value?.selected ?? [];
  const showBulk = config.options.length > 5;

  function toggle(opt: string) {
    const next = selected.includes(opt)
      ? selected.filter((x) => x !== opt)
      : [...selected, opt];
    onChange({ selected: next });
  }
  function selectAll() {
    onChange({ selected: config.options.slice() });
  }
  function clearAll() {
    onChange({ selected: [] });
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 8,
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 500,
            color: "var(--color-ink, #0f0f14)",
            lineHeight: 1.4,
          }}
        >
          {config.label}
          <span style={{ color: "var(--color-muted, #6b7280)", fontWeight: 400, marginLeft: 6 }}>
            · {selected.length}/{config.options.length}
          </span>
        </div>
        {showBulk ? (
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={selectAll}
              style={{
                border: "none",
                background: "transparent",
                color: "var(--color-muted, #6b7280)",
                fontSize: 11,
                cursor: "pointer",
                textTransform: "uppercase",
                letterSpacing: 0.8,
              }}
            >
              All
            </button>
            <button
              type="button"
              onClick={clearAll}
              style={{
                border: "none",
                background: "transparent",
                color: "var(--color-muted, #6b7280)",
                fontSize: 11,
                cursor: "pointer",
                textTransform: "uppercase",
                letterSpacing: 0.8,
              }}
            >
              Clear
            </button>
          </div>
        ) : null}
      </div>
      <ul
        style={{
          listStyle: "none",
          padding: 0,
          margin: 0,
          display: "grid",
          gap: 6,
          maxHeight: config.options.length > 8 ? 320 : "none",
          overflowY: config.options.length > 8 ? "auto" : "visible",
        }}
      >
        {config.options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <li key={opt}>
              <button
                type="button"
                onClick={() => toggle(opt)}
                aria-pressed={on}
                style={{
                  display: "flex",
                  width: "100%",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  minHeight: 44,
                  borderRadius: 6,
                  border: "1px solid var(--color-hairline, #e7e7ec)",
                  background: on
                    ? "color-mix(in srgb, var(--color-data) 12%, white)"
                    : "#fff",
                  color: "var(--color-ink, #0f0f14)",
                  fontSize: 14,
                  textAlign: "left",
                  cursor: "pointer",
                  touchAction: "manipulation",
                }}
              >
                <span
                  aria-hidden
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 20,
                    height: 20,
                    borderRadius: 4,
                    border: on
                      ? "1px solid var(--color-data, #00a3d9)"
                      : "1px solid var(--color-hairline, #e7e7ec)",
                    background: on ? "var(--color-data, #00a3d9)" : "#fff",
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                >
                  {on ? "✓" : ""}
                </span>
                <span
                  style={{
                    flex: 1,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                  title={opt}
                >
                  {opt}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const checklist: WidgetDefinition<ChecklistConfig, ChecklistValue> = {
  kind: "checklist",
  label: "Checklist",
  description: "Multi-select from a list. Antecedents · mastered-items · conditions.",
  defaultConfig,
  configSchema: checklistConfigSchema,
  valueSchema: checklistValueSchema,
  Configure,
  Run,
};
