import {
  TASK_ANALYSIS_LEVELS,
  taskAnalysisConfigSchema,
  taskAnalysisValueSchema,
  type TaskAnalysisConfig,
  type TaskAnalysisLevel,
  type TaskAnalysisValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Texas SPED Support — Task Analysis Form (Dec 2024 rev).
 * Five-letter support code legend: I, V, G, M, P (no split between
 * partial / full physical, per TEA's printed form).
 */

const defaultConfig: TaskAnalysisConfig = {
  goal: "",
  steps: [],
};

function makeDefaultValue(steps: string[]): TaskAnalysisValue {
  return {
    supports: steps.map(() => "physical" as TaskAnalysisLevel),
  };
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

const LEVEL_SHORT: Record<TaskAnalysisLevel, string> = {
  independent: "I",
  verbal: "V",
  gestural: "G",
  model: "M",
  physical: "P",
};

const LEVEL_LABEL: Record<TaskAnalysisLevel, string> = {
  independent: "I — Independent",
  verbal: "V — Verbal direction",
  gestural: "G — Gesture assist",
  model: "M — Adult model",
  physical: "P — Physical assist",
};

function Configure({
  config,
  onChange,
}: {
  config: TaskAnalysisConfig;
  onChange: (c: TaskAnalysisConfig) => void;
}) {
  function setStep(i: number, text: string) {
    const next = config.steps.slice();
    next[i] = text;
    onChange({ ...config, steps: next });
  }
  function addStep() {
    onChange({ ...config, steps: [...config.steps, ""] });
  }
  function removeStep(i: number) {
    onChange({ ...config, steps: config.steps.filter((_, j) => j !== i) });
  }
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Goal</span>
        <input
          value={config.goal}
          onChange={(e) => onChange({ ...config, goal: e.target.value })}
          placeholder="e.g. Hand washing routine"
          style={inputStyle}
        />
      </label>
      <div>
        <span style={labelStyle}>Steps ({config.steps.length})</span>
        <div style={{ display: "grid", gap: 6 }}>
          {config.steps.map((s, i) => (
            <div
              key={i}
              style={{ display: "grid", gridTemplateColumns: "32px 1fr 32px", alignItems: "center", gap: 6 }}
            >
              <span
                style={{
                  fontSize: 12,
                  color: "var(--shell-muted, #6b7280)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                #{i + 1}
              </span>
              <input
                value={s}
                onChange={(e) => setStep(i, e.target.value)}
                placeholder="Step description"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => removeStep(i)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--shell-muted, #6b7280)",
                  cursor: "pointer",
                  fontSize: 16,
                }}
                aria-label="Remove step"
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addStep}
            style={{
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px dashed var(--shell-hairline, #e7e7ec)",
              background: "#fff",
              color: "var(--shell-muted, #6b7280)",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            + Add step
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
  config: TaskAnalysisConfig;
  value: TaskAnalysisValue | undefined;
  onChange: (v: TaskAnalysisValue) => void;
}) {
  const initial = value ?? makeDefaultValue(config.steps);
  const supports: TaskAnalysisLevel[] =
    initial.supports.length === config.steps.length
      ? initial.supports
      : config.steps.map((_, i) => initial.supports[i] ?? "physical");
  const v: TaskAnalysisValue = { ...initial, supports };

  function setSupport(i: number, level: TaskAnalysisLevel) {
    const next = supports.slice();
    next[i] = level;
    onChange({ ...v, supports: next });
  }

  const independent = supports.filter((s) => s === "independent").length;

  if (config.steps.length === 0) {
    return (
      <div
        style={{
          padding: "12px 16px",
          color: "var(--shell-muted, #6b7280)",
          fontSize: 13,
          fontStyle: "italic",
        }}
      >
        Add steps to the task analysis in the template configuration.
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {config.goal ? (
        <div
          style={{
            fontSize: 13,
            color: "var(--shell-muted, #6b7280)",
            fontStyle: "italic",
          }}
        >
          Goal: {config.goal}
        </div>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 200px", gap: 12 }}>
        <label style={{ display: "block" }}>
          <span style={labelStyle}>Rubric level (optional)</span>
          <input
            value={v.rubricLevel ?? ""}
            onChange={(e) => onChange({ ...v, rubricLevel: e.target.value })}
            placeholder="e.g. 3 of 4"
            style={inputStyle}
          />
        </label>
        <div>
          <span style={labelStyle}>Independent</span>
          <div
            style={{
              padding: "8px 10px",
              borderRadius: 6,
              border: "1px solid var(--shell-hairline, #e7e7ec)",
              background: "#fff",
              fontSize: 14,
              fontVariantNumeric: "tabular-nums",
              color: "var(--shell-ink, #0f0f14)",
            }}
          >
            {independent} / {config.steps.length} (
            {Math.round((independent / config.steps.length) * 100)}%)
          </div>
        </div>
      </div>
      <div>
        <span style={labelStyle}>Steps · I V G M P legend</span>
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 4 }}>
          {config.steps.map((step, i) => (
            <li
              key={i}
              style={{
                display: "grid",
                gridTemplateColumns: "32px 1fr auto",
                alignItems: "center",
                gap: 8,
                padding: "8px 12px",
                border: "1px solid var(--shell-hairline, #e7e7ec)",
                borderRadius: 6,
                background: "#fff",
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  color: "var(--shell-muted, #6b7280)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                #{i + 1}
              </span>
              <span style={{ fontSize: 14, color: "var(--shell-ink, #0f0f14)" }}>
                {step}
              </span>
              <div style={{ display: "flex", gap: 4 }}>
                {TASK_ANALYSIS_LEVELS.map((lv) => {
                  const active = supports[i] === lv;
                  return (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => setSupport(i, lv)}
                      title={LEVEL_LABEL[lv]}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 6,
                        border: "1px solid var(--shell-hairline, #e7e7ec)",
                        background: active
                          ? "var(--shell-accent, #5e6ad2)"
                          : "#fff",
                        color: active ? "#fff" : "var(--shell-ink, #0f0f14)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {LEVEL_SHORT[lv]}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </div>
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

export const taskAnalysis: WidgetDefinition<TaskAnalysisConfig, TaskAnalysisValue> = {
  kind: "task-analysis",
  label: "Task Analysis (TEA)",
  description: "Texas task analysis — ordered steps with I/V/G/M/P support code.",
  defaultConfig,
  configSchema: taskAnalysisConfigSchema,
  valueSchema: taskAnalysisValueSchema,
  Configure,
  Run,
};
