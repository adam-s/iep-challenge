import {
  abcConfigSchema,
  abcValueSchema,
  type AbcConfig,
  type AbcIncident,
  type AbcValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Texas SPED Support — A-B-C Recording (Feb 2025 rev).
 * Six-column incident log: Date/Time, Setting, Antecedent, Behavior,
 * Consequence, Effect. Typical use is multiple incidents per session.
 */

const defaultConfig: AbcConfig = {};
const defaultValue: AbcValue = { incidents: [] };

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
  config: AbcConfig;
  onChange: (c: AbcConfig) => void;
}) {
  return (
    <label style={{ display: "block" }}>
      <span style={labelStyle}>Target behavior (optional)</span>
      <input
        value={config.targetBehavior ?? ""}
        onChange={(e) =>
          onChange({
            ...config,
            targetBehavior: e.target.value || undefined,
          })
        }
        placeholder="Leave empty to record any interfering behavior"
        style={inputStyle}
      />
    </label>
  );
}

function emptyIncident(): AbcIncident {
  return {
    when: new Date().toISOString(),
    setting: "",
    antecedent: "",
    behavior: "",
    consequence: "",
    effect: "",
  };
}

function Run({
  config,
  value,
  onChange,
}: {
  config: AbcConfig;
  value: AbcValue | undefined;
  onChange: (v: AbcValue) => void;
}) {
  const v = value ?? defaultValue;
  function setIncident(i: number, patch: Partial<AbcIncident>) {
    const next = v.incidents.slice();
    next[i] = { ...next[i]!, ...patch };
    onChange({ incidents: next });
  }
  function addIncident() {
    onChange({ incidents: [...v.incidents, emptyIncident()] });
  }
  function removeIncident(i: number) {
    onChange({ incidents: v.incidents.filter((_, j) => j !== i) });
  }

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
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
        {v.incidents.map((inc, i) => (
          <li
            key={i}
            style={{
              padding: 12,
              border: "1px solid var(--shell-hairline, #e7e7ec)",
              borderRadius: 8,
              background: "#fff",
              display: "grid",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 500,
                  textTransform: "uppercase",
                  letterSpacing: 0.8,
                  color: "var(--shell-muted, #6b7280)",
                }}
              >
                Incident #{i + 1}
              </span>
              <button
                type="button"
                onClick={() => removeIncident(i)}
                style={{
                  marginLeft: "auto",
                  border: "none",
                  background: "transparent",
                  color: "var(--shell-muted, #6b7280)",
                  cursor: "pointer",
                  fontSize: 16,
                }}
                aria-label="Remove incident"
              >
                ×
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ display: "block" }}>
                <span style={labelStyle}>Date / time</span>
                <input
                  type="datetime-local"
                  value={toLocalInput(inc.when)}
                  onChange={(e) =>
                    setIncident(i, { when: fromLocalInput(e.target.value) })
                  }
                  style={inputStyle}
                />
              </label>
              <label style={{ display: "block" }}>
                <span style={labelStyle}>Setting</span>
                <input
                  value={inc.setting}
                  onChange={(e) => setIncident(i, { setting: e.target.value })}
                  placeholder="Where did it occur?"
                  style={inputStyle}
                />
              </label>
            </div>
            <Field
              label="Antecedent — what happened immediately before"
              value={inc.antecedent}
              onChange={(s) => setIncident(i, { antecedent: s })}
            />
            <Field
              label="Behavior — objective description"
              value={inc.behavior}
              onChange={(s) => setIncident(i, { behavior: s })}
            />
            <Field
              label="Consequence — what happened immediately after"
              value={inc.consequence}
              onChange={(s) => setIncident(i, { consequence: s })}
            />
            <Field
              label="Effect — on the behavior"
              value={inc.effect}
              onChange={(s) => setIncident(i, { effect: s })}
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={addIncident}
        style={{
          padding: "10px 12px",
          borderRadius: 6,
          border: "1px dashed var(--shell-hairline, #e7e7ec)",
          background: "#fff",
          color: "var(--shell-muted, #6b7280)",
          fontSize: 13,
          cursor: "pointer",
        }}
      >
        + Add incident
      </button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
}) {
  return (
    <label style={{ display: "block" }}>
      <span style={labelStyle}>{label}</span>
      <textarea
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ ...inputStyle, resize: "vertical" }}
      />
    </label>
  );
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(s: string): string {
  if (!s) return new Date().toISOString();
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d.toISOString() : new Date().toISOString();
}

export const abc: WidgetDefinition<AbcConfig, AbcValue> = {
  kind: "abc",
  label: "A-B-C (TEA)",
  description: "Texas A-B-C recording — date/time, setting, A, B, C, effect.",
  defaultConfig,
  configSchema: abcConfigSchema,
  valueSchema: abcValueSchema,
  Configure,
  Run,
};
