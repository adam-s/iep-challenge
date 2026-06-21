import {
  rubricConfigSchema,
  rubricValueSchema,
  type RubricConfig,
  type RubricValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Rubric — anchor-based ordinal scale with named levels and descriptions.
 * Backs handwriting / writing / social-interaction / communication rubrics.
 *
 * Run UI: vertical list of levels. Each row = score badge + name +
 * description. Tap row to select. Selected row has cyan fill + white
 * text on the badge + score; deselected rows show name in ink and
 * description muted.
 */

const defaultConfig: RubricConfig = {
  label: "Quality",
  levels: [
    { score: 1, name: "Emerging", description: "Skill is not yet present; full support required." },
    { score: 2, name: "Developing", description: "Skill appears with prompts or partial support." },
    { score: 3, name: "Proficient", description: "Skill is independent and consistent across opportunities." },
    { score: 4, name: "Mastered", description: "Skill generalizes across people, settings, and materials." },
  ],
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
  config: RubricConfig;
  onChange: (c: RubricConfig) => void;
}) {
  function setLevel(i: number, patch: Partial<RubricConfig["levels"][number]>) {
    const next = config.levels.slice();
    next[i] = { ...next[i]!, ...patch };
    onChange({ ...config, levels: next });
  }
  function addLevel() {
    const lastScore = config.levels[config.levels.length - 1]?.score ?? 0;
    onChange({
      ...config,
      levels: [
        ...config.levels,
        { score: lastScore + 1, name: "Level " + (config.levels.length + 1), description: "" },
      ],
    });
  }
  function removeLevel(i: number) {
    onChange({ ...config, levels: config.levels.filter((_, j) => j !== i) });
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
        <span style={labelStyle}>Levels ({config.levels.length})</span>
        <div style={{ display: "grid", gap: 10 }}>
          {config.levels.map((lv, i) => (
            <div
              key={i}
              style={{
                display: "grid",
                gridTemplateColumns: "56px 1fr 32px",
                gap: 6,
                alignItems: "start",
              }}
            >
              <input
                type="number"
                value={lv.score}
                onChange={(e) =>
                  setLevel(i, { score: Number(e.target.value) || 0 })
                }
                style={inputStyle}
                title="Score"
              />
              <div style={{ display: "grid", gap: 4 }}>
                <input
                  value={lv.name}
                  onChange={(e) => setLevel(i, { name: e.target.value })}
                  placeholder="Level name"
                  style={inputStyle}
                />
                <textarea
                  value={lv.description}
                  onChange={(e) => setLevel(i, { description: e.target.value })}
                  placeholder="Anchor description"
                  rows={2}
                  style={{ ...inputStyle, resize: "vertical" }}
                />
              </div>
              <button
                type="button"
                onClick={() => removeLevel(i)}
                aria-label={`Remove level ${i + 1}`}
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
            onClick={addLevel}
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
            + Add level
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
  config: RubricConfig;
  value: RubricValue | undefined;
  onChange: (v: RubricValue) => void;
}) {
  const selectedScore = value?.score;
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
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
        {config.levels.map((lv) => {
          const on = selectedScore === lv.score;
          return (
            <li key={lv.score}>
              <button
                type="button"
                onClick={() => onChange({ score: lv.score, anchorName: lv.name })}
                aria-pressed={on}
                style={{
                  display: "flex",
                  width: "100%",
                  alignItems: "stretch",
                  gap: 12,
                  padding: 12,
                  minHeight: 56,
                  borderRadius: 8,
                  border: on
                    ? "1px solid var(--color-data, #00a3d9)"
                    : "1px solid var(--color-hairline, #e7e7ec)",
                  background: on
                    ? "color-mix(in srgb, var(--color-data) 10%, #fff)"
                    : "#fff",
                  color: "var(--color-ink, #0f0f14)",
                  textAlign: "left",
                  cursor: "pointer",
                  touchAction: "manipulation",
                }}
              >
                <span
                  style={{
                    flexShrink: 0,
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    background: on
                      ? "var(--color-data, #00a3d9)"
                      : "var(--color-hairline, #e7e7ec)",
                    color: on ? "#fff" : "var(--color-muted, #6b7280)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 600,
                    fontSize: 16,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {lv.score}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span
                    style={{
                      display: "block",
                      fontWeight: 600,
                      fontSize: 14,
                      color: on
                        ? "var(--color-data, #00a3d9)"
                        : "var(--color-ink, #0f0f14)",
                    }}
                  >
                    {lv.name}
                  </span>
                  {lv.description ? (
                    <span
                      style={{
                        display: "block",
                        fontSize: 13,
                        color: "var(--color-muted, #6b7280)",
                        marginTop: 2,
                        lineHeight: 1.4,
                      }}
                    >
                      {lv.description}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const rubric: WidgetDefinition<RubricConfig, RubricValue> = {
  kind: "rubric",
  label: "Rubric",
  description: "Anchor-based ordinal scale. Handwriting · writing · social · communication.",
  defaultConfig,
  configSchema: rubricConfigSchema,
  valueSchema: rubricValueSchema,
  Configure,
  Run,
};
