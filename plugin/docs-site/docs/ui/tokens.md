---
id: tokens
title: Design tokens
sidebar_position: 10
---

# Design tokens

All visual properties consumed by `@plugin/ui` primitives — colors,
radii, focus rings, avatar sizes, status-dot size, control heights,
text scale — are defined as CSS custom properties in
[`packages/ui/src/tokens.css`](https://github.com/adamsohn/waypoint/blob/main/plugin/packages/ui/src/tokens.css).

The boundary test at
[`packages/ui/src/uiTokenBoundary.test.ts`](https://github.com/adamsohn/waypoint/blob/main/plugin/packages/ui/src/uiTokenBoundary.test.ts)
forbids inline literal pixel font sizes (`text-[Npx]`) and tracking
values (`tracking-[0.NNem]`) outside `@plugin/ui`. Token references
or short Tailwind utilities (`text-sm`, `text-base`) are fine.

## Token groups

### Color
- `--ui-canvas`, `--ui-canvas-soft`, `--ui-canvas-soft-2` —
  page / surface / sub-surface backgrounds
- `--ui-surface` — bordered card surface
- `--ui-ink`, `--ui-ink-soft`, `--ui-muted`, `--ui-subtle` — text
  scale (boldest → softest)
- `--ui-hairline`, `--ui-hairline-soft` — 1px borders
- `--ui-accent`, `--ui-accent-strong`, `--ui-accent-soft`,
  `--ui-accent-soft-border` — Linear-indigo accent family
- `--ui-success`, `--ui-warn`, `--ui-danger` + `-strong` / `-soft`
  / `-soft-border` variants — semantic tones

### Radius (iter 77)
- `--ui-radius-sm` (4px) — chips, count pills
- `--ui-radius-md` (6px) — rows, buttons, inputs, cards (default)
- `--ui-radius-lg` (8px) — drawers, dialogs, gate cards
- `--ui-radius-pill` (9999px) — pills, avatars, status dots

### Focus ring (iter 77)
- `--ui-focus-ring-color`, `--ui-focus-ring-width`,
  `--ui-focus-ring-offset` — applied uniformly via
  `focus-visible:` selectors on every interactive primitive

### Avatar (iter 77)
- `--ui-avatar-size-sm` (24px), `-md` (28px), `-lg` (44px)

### Status indicator (iter 77)
- `--ui-status-dot-size` (8px)

### Control height (iter 77)
- `--ui-control-h-sm` (28px), `-md` (32px), `-lg` (40px)

### Text scale
- `--ui-text-micro`, `--ui-text-label`, `--ui-text-meta`,
  `--ui-text-body`, `--ui-text-title`, `--ui-text-subtitle`,
  `--ui-text-hero` — each with a `-leading` companion
- `--ui-tracking-tight` (-0.01em) for display type
- `--ui-tracking-eyebrow` (0.12em) for uppercase eyebrows

## Adding a new token

The bar: every new token must replace a literal that already
appears in shipped code. No speculative tokens. If a primitive wants
a value that has no token, surface it; do not silently inline a hex.
