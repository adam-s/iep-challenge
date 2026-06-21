import {
  thermometerConfigSchema,
  thermometerValueSchema,
  type ThermometerConfig,
  type ThermometerValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Thermometer — student-facing 1..N intensity scale with color ramp +
 * optional emoji. Backs feelings-thermometer self-rating, mood meters.
 *
 * Accessibility: lightness ramp (light → dark) carries information in
 * addition to hue so colorblind users still see ordinality. Selected
 * cell gets a clear outer ring beyond just color saturation.
 */

const defaultConfig: ThermometerConfig = {
  label: "How are you feeling?",
  scale: 5,
  emoji: ["😌", "🙂", "😐", "😟", "😣"],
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

// Cool → warm ramp with monotonically increasing lightness change.
// Pre-computed for scales up to 10; if scale is larger we interpolate.
function colorForLevel(level: number, scale: number): string {
  // level 1 → cool blue; level scale → warm red
  // Interpolate hue and lightness in HSL.
  const t = (level - 1) / Math.max(1, scale - 1);
  const hue = 200 - t * 200; // 200 (blue) → 0 (red)
  const sat = 70;
  const light = 75 - t * 30; // 75% → 45%
  return `hsl(${hue}, ${sat}%, ${light}%)`;
}

function Configure({
  config,
  onChange,
}: {
  config: ThermometerConfig;
  onChange: (c: ThermometerConfig) => void;
}) {
  function setEmoji(i: number, e: string) {
    const next = (config.emoji ?? []).slice();
    next[i] = e;
    onChange({ ...config, emoji: next });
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
        <span style={labelStyle}>Scale (number of levels)</span>
        <input
          type="number"
          min={2}
          max={10}
          value={config.scale}
          onChange={(e) => {
            const n = Math.max(2, Math.min(10, Number(e.target.value) || 5));
            onChange({ ...config, scale: n });
          }}
          style={inputStyle}
        />
      </label>
      <div>
        <span style={labelStyle}>Emoji per level (optional)</span>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${config.scale}, 1fr)`,
            gap: 4,
          }}
        >
          {Array.from({ length: config.scale }).map((_, i) => (
            <input
              key={i}
              value={(config.emoji ?? [])[i] ?? ""}
              onChange={(e) => setEmoji(i, e.target.value)}
              maxLength={3}
              style={{ ...inputStyle, textAlign: "center", padding: "8px 4px" }}
              title={`Level ${i + 1}`}
            />
          ))}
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
  config: ThermometerConfig;
  value: ThermometerValue | undefined;
  onChange: (v: ThermometerValue) => void;
}) {
  const selected = value?.value;
  const cells = Array.from({ length: config.scale }, (_, i) => i + 1);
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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${config.scale}, minmax(0, 1fr))`,
          gap: 6,
        }}
      >
        {cells.map((n) => {
          const on = selected === n;
          const emoji = (config.emoji ?? [])[n - 1];
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange({ value: n })}
              aria-pressed={on}
              aria-label={`Level ${n}`}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                minHeight: 72,
                borderRadius: 8,
                border: on
                  ? "2px solid var(--color-anchor, #1e3a6e)"
                  : "1px solid var(--color-hairline, #e7e7ec)",
                background: colorForLevel(n, config.scale),
                color: "var(--color-ink, #0f0f14)",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                touchAction: "manipulation",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {emoji ? <span style={{ fontSize: 22, lineHeight: 1 }}>{emoji}</span> : null}
              <span>{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const thermometer: WidgetDefinition<ThermometerConfig, ThermometerValue> = {
  kind: "thermometer",
  label: "Thermometer",
  description: "Color-coded intensity scale. Feelings · mood · self-rating.",
  defaultConfig,
  configSchema: thermometerConfigSchema,
  valueSchema: thermometerValueSchema,
  Configure,
  Run,
};
