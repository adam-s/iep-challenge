import {
  dateConfigSchema,
  dateValueSchema,
  type DateConfig,
  type DateValue,
  type WidgetDefinition,
} from "../types.js";

/**
 * Date / DateTime — explicit timestamp capture. Backdated sessions,
 * ABC incident time-of-day, milestone dates.
 */

const defaultConfig: DateConfig = {
  label: "Date",
  withTime: false,
};

const inputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "10px 12px",
  fontSize: 16,
  color: "var(--color-ink, #0f0f14)",
  background: "#fff",
  border: "1px solid var(--color-hairline, #e7e7ec)",
  borderRadius: 6,
  outline: "none",
  fontFamily: "var(--font-geist-mono, monospace)",
  fontVariantNumeric: "tabular-nums" as const,
  minHeight: 44,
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
  config: DateConfig;
  onChange: (c: DateConfig) => void;
}) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <label>
        <span style={labelStyle}>Label</span>
        <input
          value={config.label}
          onChange={(e) => onChange({ ...config, label: e.target.value })}
          style={{ ...inputStyle, fontFamily: "inherit" }}
        />
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input
          type="checkbox"
          checked={config.withTime}
          onChange={(e) => onChange({ ...config, withTime: e.target.checked })}
        />
        <span style={{ fontSize: 14, color: "var(--color-ink, #0f0f14)" }}>
          Include time of day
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
  config: DateConfig;
  value: DateValue | undefined;
  onChange: (v: DateValue) => void;
}) {
  const v = value?.value ?? "";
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
      <input
        type={config.withTime ? "datetime-local" : "date"}
        value={toInput(v, config.withTime)}
        onChange={(e) => onChange({ value: fromInput(e.target.value, config.withTime) })}
        style={inputStyle}
      />
    </div>
  );
}

function toInput(iso: string, withTime: boolean): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (!withTime) return date;
  return `${date}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromInput(s: string, withTime: boolean): string {
  if (!s) return "";
  const d = withTime ? new Date(s) : new Date(s + "T00:00:00");
  return Number.isFinite(d.getTime()) ? d.toISOString() : "";
}

export const date: WidgetDefinition<DateConfig, DateValue> = {
  kind: "date",
  label: "Date",
  description: "Explicit timestamp. Backdated sessions · incident times.",
  defaultConfig,
  configSchema: dateConfigSchema,
  valueSchema: dateValueSchema,
  Configure,
  Run,
};
