/**
 * Token catalog — the reference for the design tokens shipped in
 * @plugin/ui/tokens.css. One story per layer (spacing hierarchy,
 * type ramp, color palette) so designers + plugin authors can see
 * what's available and what it looks like.
 *
 * Iter 68. This is an orphan story (not co-located with a
 * component) — lives in storybook/stories/ because the tokens
 * themselves are global, not a component.
 */
import type { Meta, StoryObj } from "@storybook/react";
import type { ReactNode } from "react";

const meta: Meta = {
  title: "Tokens/Overview",
  parameters: { layout: "padded" },
};
export default meta;
type Story = StoryObj;

const GAP_LEVELS = [
  { name: "tight", px: 8, when: "within a component (icon + label)" },
  { name: "related", px: 12, when: "between related items in a group" },
  { name: "section", px: 24, when: "between sections in a surface" },
  { name: "block", px: 40, when: "between independent blocks" },
  { name: "region", px: 64, when: "between major regions" },
];

const TEXT_TOKENS = [
  { name: "micro", px: 10, when: "eyebrow text, status timestamps" },
  { name: "label", px: 11, when: "section eyebrows, tiny chips" },
  { name: "meta", px: 12, when: "secondary text, lighter densities of body" },
  { name: "body", px: 14, when: "default reading size" },
  { name: "title", px: 16, when: "section + card titles" },
  { name: "hero", px: 22, when: "page-level h1 (PageHeader title)" },
  { name: "display", px: 28, when: "marketing / persona landings" },
];

const ACCENT_COLORS = [
  { name: "accent", value: "var(--ui-accent)" },
  { name: "accent-soft", value: "var(--ui-accent-soft)" },
  { name: "warn", value: "var(--ui-warn)" },
  { name: "warn-soft", value: "var(--ui-warn-soft)" },
  { name: "success", value: "var(--ui-success)" },
  { name: "success-soft", value: "var(--ui-success-soft)" },
  { name: "danger", value: "var(--ui-danger)" },
  { name: "danger-soft", value: "var(--ui-danger-soft)" },
];

const NEUTRAL_COLORS = [
  { name: "canvas", value: "var(--ui-canvas)" },
  { name: "surface", value: "var(--ui-surface)" },
  { name: "canvas-soft", value: "var(--ui-canvas-soft)" },
  { name: "hairline", value: "var(--ui-hairline)" },
  { name: "subtle", value: "var(--ui-subtle)" },
  { name: "muted", value: "var(--ui-muted)" },
  { name: "ink-soft", value: "var(--ui-ink-soft)" },
  { name: "ink", value: "var(--ui-ink)" },
];

function SectionLabel({ children }: { children: ReactNode }): ReactNode {
  return (
    <h3
      style={{
        fontSize: 11,
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.12em",
        color: "var(--ui-muted)",
        marginBottom: 12,
      }}
    >
      {children}
    </h3>
  );
}

export const SpacingHierarchy: Story = {
  render: () => (
    <div style={{ maxWidth: 700, display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <SectionLabel>Spacing — the hierarchy</SectionLabel>
        <p style={{ color: "var(--ui-ink)", fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
          Whitespace IS the grouping signal. Same idea as h1/h2/h3 expressed
          through gap distance. Pick the SEMANTIC level that matches the
          relationship between what's above and what's below — not a
          numeric value.
        </p>
        <ul style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {GAP_LEVELS.map((g) => (
            <li
              key={g.name}
              style={{
                display: "grid",
                gridTemplateColumns: "120px 80px 1fr",
                alignItems: "center",
                gap: 16,
              }}
            >
              <code style={{ fontSize: 12, color: "var(--ui-accent)" }}>
                --ui-gap-{g.name}
              </code>
              <span style={{ fontSize: 12, color: "var(--ui-muted)", fontFamily: "monospace" }}>
                {g.px}px
              </span>
              <span
                aria-hidden
                style={{
                  display: "block",
                  height: 4,
                  width: g.px * 4,
                  background: "var(--ui-accent)",
                  borderRadius: 2,
                }}
                title={g.when}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  ),
};

export const TypeRamp: Story = {
  render: () => (
    <div style={{ maxWidth: 700 }}>
      <SectionLabel>Type scale</SectionLabel>
      <ul style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {TEXT_TOKENS.map((t) => (
          <li key={t.name} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span
              style={{
                fontSize: `var(--ui-text-${t.name})`,
                lineHeight: `var(--ui-text-${t.name}-leading)`,
                color: "var(--ui-ink)",
              }}
            >
              The team gathered; attendance recorded.
            </span>
            <code style={{ fontSize: 11, color: "var(--ui-muted)" }}>
              --ui-text-{t.name} ({t.px}px) — {t.when}
            </code>
          </li>
        ))}
      </ul>
    </div>
  ),
};

export const ColorPalette: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 32, maxWidth: 700 }}>
      <div>
        <SectionLabel>Accent + status</SectionLabel>
        <ul style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {ACCENT_COLORS.map((c) => (
            <li
              key={c.name}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                border: "1px solid var(--ui-hairline)",
                borderRadius: 6,
                overflow: "hidden",
              }}
            >
              <span
                style={{ display: "block", height: 60, background: c.value }}
              />
              <code
                style={{
                  fontSize: 11,
                  color: "var(--ui-muted)",
                  padding: "6px 10px",
                }}
              >
                {c.name}
              </code>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <SectionLabel>Neutral surfaces</SectionLabel>
        <ul style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {NEUTRAL_COLORS.map((c) => (
            <li
              key={c.name}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                border: "1px solid var(--ui-hairline)",
                borderRadius: 6,
                overflow: "hidden",
              }}
            >
              <span style={{ display: "block", height: 60, background: c.value }} />
              <code
                style={{
                  fontSize: 11,
                  color: "var(--ui-muted)",
                  padding: "6px 10px",
                }}
              >
                {c.name}
              </code>
            </li>
          ))}
        </ul>
      </div>
    </div>
  ),
};
