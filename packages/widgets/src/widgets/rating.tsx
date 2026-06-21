import {
  ratingConfigSchema,
  ratingValueSchema,
  type RatingConfig,
  type RatingValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Rating — Likert-shape segmented control. Backs DBR (0–10), MAS (0–6),
 * QABF (0–3), Vineland items (0/1/2), VB-MAPP milestones (0/1), and
 * any anchored ordinal scale.
 *
 * Run UI: equal-width segmented cells via grid (no overflow on phone).
 * Anchor labels render above the cell row, aligned to low / mid / high.
 * Selected cell uses --color-data fill + white numeral; unselected uses
 * hairline border + ink numeral.
 */

const defaultConfig: RatingConfig = {
  label: "Rating",
  min: 0,
  max: 10,
  step: 1,
  anchorLow: "Never",
  anchorMid: "Sometimes",
  anchorHigh: "Always",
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
  config: RatingConfig;
  onChange: (c: RatingConfig) => void;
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
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <label>
          <span style={labelStyle}>Min</span>
          <input
            type="number"
            value={config.min}
            onChange={(e) =>
              onChange({ ...config, min: Number(e.target.value) || 0 })
            }
            style={inputStyle}
          />
        </label>
        <label>
          <span style={labelStyle}>Max</span>
          <input
            type="number"
            value={config.max}
            onChange={(e) =>
              onChange({ ...config, max: Number(e.target.value) || 10 })
            }
            style={inputStyle}
          />
        </label>
        <label>
          <span style={labelStyle}>Step</span>
          <input
            type="number"
            min={1}
            value={config.step}
            onChange={(e) =>
              onChange({
                ...config,
                step: Math.max(1, Number(e.target.value) || 1),
              })
            }
            style={inputStyle}
          />
        </label>
      </div>
      <label>
        <span style={labelStyle}>Anchor (low)</span>
        <input
          value={config.anchorLow}
          onChange={(e) => onChange({ ...config, anchorLow: e.target.value })}
          style={inputStyle}
        />
      </label>
      <label>
        <span style={labelStyle}>Anchor (mid) — optional</span>
        <input
          value={config.anchorMid ?? ""}
          onChange={(e) =>
            onChange({
              ...config,
              anchorMid: e.target.value || undefined,
            })
          }
          style={inputStyle}
        />
      </label>
      <label>
        <span style={labelStyle}>Anchor (high)</span>
        <input
          value={config.anchorHigh}
          onChange={(e) => onChange({ ...config, anchorHigh: e.target.value })}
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
  config: RatingConfig;
  value: RatingValue | undefined;
  onChange: (v: RatingValue) => void;
}) {
  const cells: number[] = [];
  for (let n = config.min; n <= config.max; n += config.step) cells.push(n);
  const selected = value?.score;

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
        </div>
        {selected !== undefined ? (
          <div
            style={{
              fontVariantNumeric: "tabular-nums",
              fontSize: 22,
              fontWeight: 600,
              color: "var(--color-data, #00a3d9)",
              lineHeight: 1,
            }}
          >
            {selected}
          </div>
        ) : null}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))`,
          gap: 4,
        }}
      >
        {cells.map((n) => {
          const on = selected === n;
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange({ score: n })}
              aria-pressed={on}
              style={{
                aspectRatio: cells.length <= 6 ? "1 / 1" : "auto",
                minHeight: 44,
                borderRadius: 6,
                border: "1px solid var(--color-hairline, #e7e7ec)",
                background: on ? "var(--color-data, #00a3d9)" : "#fff",
                color: on ? "#fff" : "var(--color-ink, #0f0f14)",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                touchAction: "manipulation",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {n}
            </button>
          );
        })}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: config.anchorMid
            ? "1fr 1fr 1fr"
            : "1fr 1fr",
          marginTop: 6,
          fontSize: 11,
          color: "var(--color-muted, #6b7280)",
        }}
      >
        <span style={{ textAlign: "left" }}>{config.anchorLow}</span>
        {config.anchorMid ? (
          <span style={{ textAlign: "center" }}>{config.anchorMid}</span>
        ) : null}
        <span style={{ textAlign: "right" }}>{config.anchorHigh}</span>
      </div>
    </div>
  );
}

export const rating: WidgetDefinition<RatingConfig, RatingValue> = {
  kind: "rating",
  label: "Rating",
  description: "Likert-style scale with low/mid/high anchors. DBR · MAS · QABF · Vineland.",
  defaultConfig,
  configSchema: ratingConfigSchema,
  valueSchema: ratingValueSchema,
  Configure,
  Run,
};
