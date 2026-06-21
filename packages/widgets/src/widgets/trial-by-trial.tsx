import {
  PROMPT_LEVELS,
  TRIAL_RESPONSES,
  trialByTrialConfigSchema,
  trialByTrialValueSchema,
  type PromptLevel,
  type TrialByTrialConfig,
  type TrialByTrialValue,
  type TrialEntry,
  type TrialResponse,
  type WidgetDefinition,
} from "../types.js";

/**
 * Texas SPED Support — Trial-by-Trial Recording (Feb 2025 rev).
 * Captures one session: 10 trials (configurable), +/-/NR response per trial,
 * optional prompt level per trial, notes, % correct.
 */

const defaultConfig: TrialByTrialConfig = {
  goal: "",
  trialCount: 10,
  showPromptLevels: false,
};

function makeDefaultTrials(n: number): TrialEntry[] {
  return Array.from({ length: n }, () => ({ response: "NR" as const }));
}

function makeDefaultValue(n: number): TrialByTrialValue {
  return { trials: makeDefaultTrials(n) };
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

const PROMPT_SHORT: Record<PromptLevel, string> = {
  independent: "I",
  verbal: "V",
  gestural: "G",
  model: "M",
  partial_physical: "Pp",
  full_physical: "Pf",
};

function nextResponse(r: TrialResponse): TrialResponse {
  const i = TRIAL_RESPONSES.indexOf(r);
  return TRIAL_RESPONSES[(i + 1) % TRIAL_RESPONSES.length]!;
}

function responseColor(r: TrialResponse) {
  if (r === "+") return { bg: "var(--shell-accent, #5e6ad2)", fg: "#fff" };
  if (r === "-") return { bg: "#8a342a", fg: "#fff" };
  return { bg: "#fff", fg: "var(--shell-muted, #6b7280)" };
}

function Configure({
  config,
  onChange,
}: {
  config: TrialByTrialConfig;
  onChange: (c: TrialByTrialConfig) => void;
}) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Goal</span>
        <input
          value={config.goal}
          onChange={(e) => onChange({ ...config, goal: e.target.value })}
          placeholder="e.g. Identify letter sounds A–F"
          style={inputStyle}
        />
      </label>
      <label style={{ display: "block" }}>
        <span style={labelStyle}>Trials per session</span>
        <input
          type="number"
          min={1}
          max={40}
          value={config.trialCount}
          onChange={(e) =>
            onChange({
              ...config,
              trialCount: Math.max(1, Math.min(40, Number(e.target.value) || 10)),
            })
          }
          style={inputStyle}
        />
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input
          type="checkbox"
          checked={config.showPromptLevels}
          onChange={(e) =>
            onChange({ ...config, showPromptLevels: e.target.checked })
          }
        />
        <span style={{ fontSize: 14, color: "var(--shell-ink, #0f0f14)" }}>
          Record prompt level per trial
        </span>
      </label>
    </div>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: TrialByTrialConfig;
  value: TrialByTrialValue | undefined;
  onChange: (v: TrialByTrialValue) => void;
}) {
  const N = config.trialCount;
  const initial = value ?? makeDefaultValue(N);
  const trials: TrialEntry[] =
    initial.trials.length === N
      ? initial.trials
      : Array.from({ length: N }, (_, i) =>
          initial.trials[i] ?? { response: "NR" as const },
        );
  const v: TrialByTrialValue = { ...initial, trials };

  function cycleResponse(i: number) {
    const next = trials.slice();
    const current = next[i] ?? { response: "NR" as const };
    next[i] = { ...current, response: nextResponse(current.response) };
    onChange({ ...v, trials: next });
  }

  function setPromptLevel(i: number, pl: PromptLevel | undefined) {
    const next = trials.slice();
    const current = next[i] ?? { response: "NR" as const };
    next[i] = { response: current.response, ...(pl ? { promptLevel: pl } : {}) };
    onChange({ ...v, trials: next });
  }

  const correct = trials.filter((t) => t.response === "+").length;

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
      <div>
        <span style={labelStyle}>Trials (tap to cycle + / − / NR)</span>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${Math.min(N, 10)}, minmax(0, 1fr))`,
            gap: 6,
          }}
        >
          {trials.map((t, i) => {
            const c = responseColor(t.response);
            return (
              <button
                key={i}
                type="button"
                onClick={() => cycleResponse(i)}
                aria-label={`Trial ${i + 1}: ${t.response}`}
                style={{
                  aspectRatio: "1 / 1",
                  borderRadius: 6,
                  border: "1px solid var(--shell-hairline, #e7e7ec)",
                  background: c.bg,
                  color: c.fg,
                  fontSize: 18,
                  fontWeight: 600,
                  cursor: "pointer",
                  touchAction: "manipulation",
                }}
              >
                {t.response}
              </button>
            );
          })}
        </div>
        <div
          style={{
            marginTop: 6,
            fontSize: 12,
            color: "var(--shell-muted, #6b7280)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {correct} / {N} correct (
          {N === 0 ? 0 : Math.round((correct / N) * 100)}%)
        </div>
      </div>
      {config.showPromptLevels ? (
        <div>
          <span style={labelStyle}>Prompt level per trial</span>
          <div style={{ display: "grid", gap: 4 }}>
            {trials.map((t, i) => (
              <div
                key={i}
                style={{
                  display: "grid",
                  gridTemplateColumns: "32px 1fr",
                  alignItems: "center",
                  gap: 8,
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
                <select
                  value={t.promptLevel ?? ""}
                  onChange={(e) =>
                    setPromptLevel(
                      i,
                      e.target.value === ""
                        ? undefined
                        : (e.target.value as PromptLevel),
                    )
                  }
                  style={inputStyle}
                >
                  <option value="">—</option>
                  {PROMPT_LEVELS.map((pl) => (
                    <option key={pl} value={pl}>
                      {PROMPT_SHORT[pl]} — {pl.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      ) : null}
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

export const trialByTrial: WidgetDefinition<TrialByTrialConfig, TrialByTrialValue> = {
  kind: "trial-by-trial",
  label: "Trial-by-Trial (TEA)",
  description: "Texas trial-by-trial recording — +/-/NR per trial, % correct.",
  defaultConfig,
  configSchema: trialByTrialConfigSchema,
  valueSchema: trialByTrialValueSchema,
  Configure,
  Run,
};
