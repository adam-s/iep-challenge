import type { ButtonHTMLAttributes } from "react";
import {
  counterConfigSchema,
  counterValueSchema,
  type CounterConfig,
  type CounterValue,
  type WidgetDefinition,
} from "../types.js";

const defaultConfig: CounterConfig = {
  label: "Count",
  min: 0,
  max: null,
  step: 1,
};

function Configure({
  config,
  onChange,
}: {
  config: CounterConfig;
  onChange: (c: CounterConfig) => void;
}) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <LabeledInput
        label="Label"
        value={config.label}
        onChange={(v) => onChange({ ...config, label: v })}
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <LabeledInput
          label="Min"
          type="number"
          value={config.min ?? ""}
          onChange={(v) =>
            onChange({ ...config, min: v === "" ? null : Number(v) })
          }
        />
        <LabeledInput
          label="Max"
          type="number"
          value={config.max ?? ""}
          onChange={(v) =>
            onChange({ ...config, max: v === "" ? null : Number(v) })
          }
        />
      </div>
      <LabeledInput
        label="Step"
        type="number"
        value={config.step}
        onChange={(v) =>
          onChange({ ...config, step: Math.max(1, Number(v) || 1) })
        }
      />
    </div>
  );
}

function Run({
  config,
  value,
  onChange,
}: {
  config: CounterConfig;
  value: CounterValue | undefined;
  onChange: (v: CounterValue) => void;
}) {
  const count = value?.count ?? config.min ?? 0;
  const dec = () => {
    const next = count - config.step;
    if (config.min !== null && next < config.min) return;
    onChange({ count: next });
  };
  const inc = () => {
    const next = count + config.step;
    if (config.max !== null && next > config.max) return;
    onChange({ count: next });
  };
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
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: "14px 16px",
          border: "1px solid var(--shell-hairline, #e7e7ec)",
          borderRadius: 8,
          background: "#fff",
        }}
      >
        <CounterButton onClick={dec} aria-label="Decrement">
          −
        </CounterButton>
        <div
          style={{
            fontSize: 32,
            fontVariantNumeric: "tabular-nums",
            fontWeight: 600,
            color: "var(--shell-ink, #0f0f14)",
            minWidth: 56,
            textAlign: "center",
          }}
        >
          {count}
        </div>
        <CounterButton onClick={inc} aria-label="Increment">
          +
        </CounterButton>
      </div>
    </div>
  );
}

function CounterButton({
  children,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...rest}
      style={{
        width: 56,
        height: 56,
        borderRadius: 8,
        border: "1px solid var(--shell-hairline, #e7e7ec)",
        background: "#fff",
        color: "var(--shell-ink, #0f0f14)",
        fontSize: 26,
        fontWeight: 500,
        cursor: "pointer",
        touchAction: "manipulation",
      }}
    >
      {children}
    </button>
  );
}

function LabeledInput({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label style={{ display: "block" }}>
      <span
        style={{
          display: "block",
          fontSize: 11,
          fontWeight: 500,
          textTransform: "uppercase",
          letterSpacing: 0.8,
          color: "var(--shell-muted, #6b7280)",
          marginBottom: 4,
        }}
      >
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          display: "block",
          width: "100%",
          boxSizing: "border-box",
          padding: "8px 10px",
          fontSize: 14,
          color: "var(--shell-ink, #0f0f14)",
          background: "#fff",
          border: "1px solid var(--shell-hairline, #e7e7ec)",
          borderRadius: 6,
          outline: "none",
        }}
      />
    </label>
  );
}

export const counter: WidgetDefinition<CounterConfig, CounterValue> = {
  kind: "counter",
  label: "Counter",
  description: "Tap +/− to count events. Stores a single integer.",
  defaultConfig,
  configSchema: counterConfigSchema,
  valueSchema: counterValueSchema,
  Configure,
  Run,
};
