import {
  zonePickerConfigSchema,
  zonePickerValueSchema,
  type Zone,
  type ZonePickerConfig,
  type ZonePickerValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Zone picker — Zones of Regulation self-check-in. Four colored zones
 * with title-case names. Selected zone gets a navy outer ring (works
 * for colorblind users in addition to fill color).
 *
 * Yellow zone uses dark text on yellow (contrast); blue/green/red use
 * white text.
 */

const defaultConfig: ZonePickerConfig = {
  label: "Zone check-in",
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

const ZONE_META: Record<
  Zone,
  { label: string; bg: string; fg: string; sub: string }
> = {
  blue: {
    label: "Blue zone",
    bg: "#3b82c4",
    fg: "#ffffff",
    sub: "Sad · tired · sick · bored",
  },
  green: {
    label: "Green zone",
    bg: "#3a9b5e",
    fg: "#ffffff",
    sub: "Calm · happy · focused · ready",
  },
  yellow: {
    label: "Yellow zone",
    bg: "#e9b949",
    fg: "#1b232e",
    sub: "Worried · silly · excited · frustrated",
  },
  red: {
    label: "Red zone",
    bg: "#c4564a",
    fg: "#ffffff",
    sub: "Angry · panicked · out of control",
  },
};

const ZONE_ORDER: Zone[] = ["blue", "green", "yellow", "red"];

function Configure({
  config,
  onChange,
}: {
  config: ZonePickerConfig;
  onChange: (c: ZonePickerConfig) => void;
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
      <div
        style={{
          padding: 12,
          background: "color-mix(in srgb, var(--color-muted) 8%, #fff)",
          border: "1px solid var(--color-hairline, #e7e7ec)",
          borderRadius: 6,
          fontSize: 12,
          color: "var(--color-muted, #6b7280)",
          lineHeight: 1.5,
        }}
      >
        Zones are fixed to the Zones of Regulation framework: blue (low
        energy), green (ready), yellow (heightened), red (intense).
      </div>
    </div>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: ZonePickerConfig;
  value: ZonePickerValue | undefined;
  onChange: (v: ZonePickerValue) => void;
}) {
  const selected = value?.zone;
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
          gridTemplateColumns: "1fr 1fr",
          gap: 8,
        }}
      >
        {ZONE_ORDER.map((z) => {
          const meta = ZONE_META[z];
          const on = selected === z;
          return (
            <button
              key={z}
              type="button"
              onClick={() => onChange({ zone: z })}
              aria-pressed={on}
              style={{
                padding: "16px 14px",
                minHeight: 88,
                borderRadius: 10,
                border: on
                  ? "3px solid var(--color-anchor, #1e3a6e)"
                  : "1px solid var(--color-hairline, #e7e7ec)",
                background: meta.bg,
                color: meta.fg,
                textAlign: "left",
                cursor: "pointer",
                touchAction: "manipulation",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 700 }}>
                {meta.label}
              </span>
              <span style={{ fontSize: 11, opacity: 0.92 }}>{meta.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const zonePicker: WidgetDefinition<ZonePickerConfig, ZonePickerValue> = {
  kind: "zone-picker",
  label: "Zone picker",
  description: "Zones of Regulation self-check-in. Blue · Green · Yellow · Red.",
  defaultConfig,
  configSchema: zonePickerConfigSchema,
  valueSchema: zonePickerValueSchema,
  Configure,
  Run,
};
