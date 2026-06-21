import {
  masteryRowConfigSchema,
  masteryRowValueSchema,
  type MasteryRowConfig,
  type MasteryRowValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Mastery row — items × small ordinal scale. Backs VB-MAPP milestones
 * (0/1), ABLLS-R skills (0-2 or 0-4), AFLS items, Vineland items.
 *
 * Run UI: list of items, each row has the item label on the left and a
 * compact N-button ordinal selector on the right (0..maxScore). Bottom
 * shows total mastered (selected score == maxScore) / total items.
 */

const defaultConfig: MasteryRowConfig = {
  label: "Skill checklist",
  items: ["Item A", "Item B", "Item C", "Item D"],
  maxScore: 2,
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
  config: MasteryRowConfig;
  onChange: (c: MasteryRowConfig) => void;
}) {
  function setItem(i: number, text: string) {
    const next = config.items.slice();
    next[i] = text;
    onChange({ ...config, items: next });
  }
  function addItem() {
    onChange({ ...config, items: [...config.items, ""] });
  }
  function removeItem(i: number) {
    onChange({ ...config, items: config.items.filter((_, j) => j !== i) });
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
        <span style={labelStyle}>Max score per item</span>
        <input
          type="number"
          min={1}
          max={10}
          value={config.maxScore}
          onChange={(e) =>
            onChange({
              ...config,
              maxScore: Math.max(
                1,
                Math.min(10, Number(e.target.value) || 2),
              ),
            })
          }
          style={inputStyle}
        />
      </label>
      <div>
        <span style={labelStyle}>Items ({config.items.length})</span>
        <div style={{ display: "grid", gap: 6 }}>
          {config.items.map((item, i) => (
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
                value={item}
                onChange={(e) => setItem(i, e.target.value)}
                placeholder={`Item ${i + 1}`}
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => removeItem(i)}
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
            onClick={addItem}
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
  config: MasteryRowConfig;
  value: MasteryRowValue | undefined;
  onChange: (v: MasteryRowValue) => void;
}) {
  const scores: number[] =
    value?.scores && value.scores.length === config.items.length
      ? value.scores
      : config.items.map(() => 0);

  function setScore(i: number, s: number) {
    const next = scores.slice();
    next[i] = s;
    onChange({ scores: next });
  }

  const mastered = scores.filter((s) => s === config.maxScore).length;
  const total = config.items.length;
  const ordinals: number[] = [];
  for (let n = 0; n <= config.maxScore; n++) ordinals.push(n);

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
            · {mastered}/{total} mastered
          </span>
        </div>
      </div>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 4 }}>
        {config.items.map((item, i) => (
          <li
            key={i}
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) auto",
              alignItems: "center",
              gap: 12,
              padding: "8px 12px",
              border: "1px solid var(--color-hairline, #e7e7ec)",
              borderRadius: 6,
              background: scores[i] === config.maxScore
                ? "color-mix(in srgb, var(--color-ok) 8%, #fff)"
                : "#fff",
            }}
          >
            <span
              style={{
                fontSize: 14,
                color: "var(--color-ink, #0f0f14)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={item}
            >
              {item}
            </span>
            <span style={{ display: "flex", gap: 4 }}>
              {ordinals.map((n) => {
                const on = scores[i] === n;
                const isMax = n === config.maxScore;
                const isZero = n === 0;
                // Visual ramp: 0 = neutral (low emphasis — "no progress"),
                // 1..max-1 = cyan (some progress), max = moss (mastered).
                // Off cells stay white with hairline.
                const bg = !on
                  ? "#fff"
                  : isZero
                    ? "var(--color-hairline, #e7e7ec)"
                    : isMax
                      ? "var(--color-ok, #2f8f5e)"
                      : "var(--color-data, #00a3d9)";
                const fg = !on
                  ? "var(--color-ink, #0f0f14)"
                  : isZero
                    ? "var(--color-muted, #6b7280)"
                    : "#fff";
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setScore(i, n)}
                    aria-pressed={on}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 6,
                      border: "1px solid var(--color-hairline, #e7e7ec)",
                      background: bg,
                      color: fg,
                      fontSize: 13,
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                      cursor: "pointer",
                      touchAction: "manipulation",
                    }}
                  >
                    {n}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const masteryRow: WidgetDefinition<MasteryRowConfig, MasteryRowValue> = {
  kind: "mastery-row",
  label: "Mastery row",
  description: "Items × ordinal scale. VB-MAPP · ABLLS-R · AFLS · Vineland.",
  defaultConfig,
  configSchema: masteryRowConfigSchema,
  valueSchema: masteryRowValueSchema,
  Configure,
  Run,
};
