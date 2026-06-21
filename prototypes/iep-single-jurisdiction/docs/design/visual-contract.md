# Visual Contract — IEP case-management

This document is the *visual* counterpart to [primitives.md](./primitives.md). Primitives.md decides **which primitive owns each problem shape**. This doc decides **what every visible element looks like**, so two routes can never converge on the same primitive and still feel like different products.

Tokens are already centralized in [`src/lib/design/tokens.ts`](../../prototypes/iep-case-management/src/lib/design/tokens.ts) and [`src/app/globals.css`](../../prototypes/iep-case-management/src/app/globals.css). This contract is the rule about **how routes are allowed to use them**.

## The Rule

Route files under `prototypes/iep-case-management/src/app/**` may **not** author visual decisions. They compose primitives. Color, typography, radius, border weight, shadow, density, and state styling all live inside primitives.

The only utilities a route file may use are **layout** utilities — `flex`, `grid`, `gap-*`, `space-y-*`, `space-x-*`, `items-*`, `justify-*`, `cols-*`, `col-span-*`, `row-*`, `min-w-*`, `max-w-*`, `w-*`, `h-*`, `hidden`, `block`, `sm:`/`md:`/`lg:` variants of those — plus the SPACE-scale paddings `p-{1,2,3,4,6,8,12}` / `px-` / `py-` / `m-`.

Everything else — `text-*`, `font-*`, `bg-*`, `border-*` (color), `rounded-*`, `shadow-*`, arbitrary `[…]` values, inline `style={}` — is a primitive's job.

## The Vocabulary

### Color

Use only semantic tokens. Never raw Tailwind colors (no `bg-red-500`, no `text-amber-600`).

| Class of color | Tokens | Used for |
|---|---|---|
| Status — surface | `bg-status-{ok,warning,overdue,info}-surface` | Soft tint behind status content |
| Status — fg | `text-status-{ok,warning,overdue,info}-fg` | Status text on a status surface |
| Status — border | `border-status-{ok,warning,overdue,info}-border` | Rings/dividers in status tone |
| Status — solid | `text-status-{ok,warning,overdue,info}` | Icons, dots, accents |
| Surface ladder | `bg-bg-canvas` (page) · `bg-bg-surface` (cards) · `bg-bg-surface-muted` (section dividers, table headers, pills) · `bg-bg-surface-sunk` (wells, empty regions) | Background hierarchy |
| Foreground ladder | `text-fg-default` (body) · `text-fg-muted` (caption/help) · `text-fg-subtle` (eyebrow/timestamp; large-text only) | Ink hierarchy |
| Borders | `border-border-hairline` (default) · `border-border-default` (emphasized) | Lines |
| Focus | `ring-ring-focus` | Keyboard focus rings (baked into primitives) |

Status helpers in `tokens.ts` — `statusSurface()`, `statusForeground()`, `statusSolid()`, `statusRail()`, `statusBorder()` — are the only allowed way to *compose* multiple status classes. Inline `bg-status-X-surface text-status-X-fg …` strings in primitives must be replaced by helpers.

### Typography

Five tones, applied **only** through the typography primitives in [`Typography.tsx`](../../prototypes/iep-case-management/src/components/primitives/Typography.tsx). Never write `text-hero`, `text-title`, `text-body`, `text-label`, `text-micro`, `font-heading`, `font-medium`, `font-semibold`, `tracking-*`, or `leading-*` in route code.

| Primitive | Token | Use |
|---|---|---|
| `<Heading level={1}>` | `text-hero font-heading text-fg-default` | One per page — the decision sentence |
| `<Heading level={2}>` | `text-title font-heading text-fg-default` | Section headers inside a page |
| `<Heading level={3}>` | `text-body font-medium text-fg-default` | Subsection headers / card titles when no eyebrow |
| `<Heading level={4}>` | `text-label font-medium text-fg-default` | Group labels inside a card or panel |
| `<Body>` | `text-body text-fg-default` | Default reading text |
| `<Body muted>` | `text-body text-fg-muted` | Descriptive paragraphs |
| `<Caption>` | `text-label text-fg-muted` | Help text, time/state slot copy, dense row context |
| `<Micro>` | `text-micro text-fg-subtle` | Timestamps, pinpoints, footnotes |
| `<Label>` | `text-label font-medium text-fg-default` | Field labels |
| `<Eyebrow>` | `text-label uppercase tracking-wide text-fg-subtle` | Eyebrow above titles |

Numeric strings that align in columns (sparklines, deadlines, percentages) wrap in `<Body numeric>` / `<Caption numeric>` / `<Micro numeric>` to get tabular figures.

### Spacing

Only the SPACE scale — `1` (4px), `2` (8px), `3` (12px), `4` (16px), `6` (24px), `8` (32px), `12` (48px). Allowed prefixes in routes: `gap-`, `space-y-`, `space-x-`, `p-`, `px-`, `py-`, `pt-`, `pr-`, `pb-`, `pl-`, `m-`, `mx-`, `my-`, `mt-`, `mr-`, `mb-`, `ml-`. Never an arbitrary `[…]` value. Never `px-2.5`, `py-1.5`, etc. — those tier values live inside primitives only.

### Radius

Three steps only. No `xl`, `2xl`, `3xl`, `4xl` in primitives.

| Token | Used by |
|---|---|
| `rounded-sm` | Chips, badges, status pills, dots |
| `rounded-md` | Controls — buttons, inputs, tabs, rows |
| `rounded-lg` | Cards, panels, drawers, page surfaces |
| `rounded-full` | Pills, avatars, dot indicators |

### Elevation

Three steps from `globals.css`. Never inline `shadow-[…]`.

| Token | Used by |
|---|---|
| `shadow-elev-0` | Flat surfaces — rows, table cells, default |
| `shadow-elev-1` | Cards, queue rows in comfortable density |
| `shadow-elev-2` | Drawers, popovers, sticky `PageHeader` on scroll |

Shadow never encodes status — color does that.

### Density

| Element | Height range |
|---|---|
| `ActionRow` | 56–72px |
| `TrackBoardRow` | 64–80px |
| `EntityLookupRow` | 84–104px |
| `PrReviewersList` row | 48–64px |
| Button — `xs` / `sm` / `default` / `lg` / `icon` | from `ui/button.tsx` CVA |
| Input / Select / Textarea | 32px (compact), 40px (comfortable) — locked in field primitives |

Routes never set heights on these elements.

### State

Hover, focus, active, disabled, pending, and error are baked into primitives. Routes cannot author state styling.

- Focus: every interactive primitive shows `ring-2 ring-ring-focus` (or the shadcn `focus-visible:ring-3 ring-ring/50` equivalent for `ui/*` floor primitives).
- Disabled: `opacity-50 pointer-events-none` on the primitive — never reproduced in route code.
- Pending: shown by the primitive (`Button` aria-busy, `WorkflowForm` data-status="pending", etc.). Routes pass a boolean, primitives style it.
- Error: messages live near the affected field via `WorkflowField error={…}` and near the submit action via `WorkflowForm error={…}`. Routes never style error text directly.

### Action grammar

- **One primary verb per unit.** Top-right of a panel, bottom-right of a form, right side of a row.
- **Labels are imperative and name the destination.** "Open", "Sign and send", "Send notice", "Return with note." Not "View" / "Go" / "Click here."
- **Primary vs secondary:** `<Button>` (filled), `<Button variant="outline">` or `<Button variant="ghost">`. Destructive: `<Button variant="destructive">`. Wrap pairs in `<ActionPair>` so spacing/hierarchy is uniform.

## What lives where

| Concern | Single source |
|---|---|
| Color, type, spacing, radius, elevation, motion **values** | [`tokens.ts`](../../prototypes/iep-case-management/src/lib/design/tokens.ts) + [`globals.css`](../../prototypes/iep-case-management/src/app/globals.css) |
| Status color **composition** | `statusSurface()` / `statusForeground()` / `statusSolid()` / `statusRail()` / `statusBorder()` in `tokens.ts` |
| Typography **application** | [`Typography.tsx`](../../prototypes/iep-case-management/src/components/primitives/Typography.tsx) |
| Containers | [`Panel.tsx`](../../prototypes/iep-case-management/src/components/primitives/Panel.tsx) (bare surface), [`Card.tsx`](../../prototypes/iep-case-management/src/components/primitives/Card.tsx) (titled), `WorkflowForm` (forms), `DisclosureCard` (long content) |
| Detail key/value | [`KeyValue.tsx`](../../prototypes/iep-case-management/src/components/primitives/KeyValue.tsx) |
| Action layouts | [`ActionPair.tsx`](../../prototypes/iep-case-management/src/components/primitives/ActionPair.tsx) |
| Fields | [`fields/`](../../prototypes/iep-case-management/src/components/primitives/fields/) — `TextField`, `TextAreaField`, `SelectField`, plus `WorkflowField` from `WorkflowForm.tsx` |

## What route files are explicitly forbidden

Disallowed in `prototypes/iep-case-management/src/app/**` (the lint rule `no-route-visual-utilities` enforces this):

- `text-xs`, `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-2xl`, `text-3xl`, `text-4xl`, `text-5xl`, `text-6xl`
- `text-hero`, `text-title`, `text-body`, `text-label`, `text-micro` (use typography primitives instead)
- `font-medium`, `font-semibold`, `font-bold`, `font-heading`, `font-numeric`
- `leading-*`, `tracking-*`
- `bg-*` except for `bg-bg-canvas|surface|surface-muted|surface-sunk` and `bg-status-*` on inline status accents inside primitives (routes should not need these)
- `text-*` and `border-*` color tokens (other than the layout-only `text-center` / `text-left` / `text-right`)
- `rounded-*`
- `shadow-*`
- `border-2`, `border-4`, or any `border-{n}` weight
- arbitrary `[…]` values inside any class
- `style={…}` (allow-list: dynamic positioning only — `top`, `left`, `transform`, `width`/`height` for measured values)

Allowed: layout (`flex`, `grid`, `gap-*`, `space-y-*`, `items-*`, `justify-*`, `cols-*`, `col-span-*`, `min-w-*`, `max-w-*`, `w-*`, `h-*`, `hidden`, `block`, responsive variants); SPACE-scale paddings/margins (`p-`, `px-`, `py-`, `m-`, with values from `{1,2,3,4,6,8,12}` only).

## Exemptions

The following directories are exempt from the route-utility rule because they are the source of the visual decisions:

- `prototypes/iep-case-management/src/components/primitives/**`
- `prototypes/iep-case-management/src/components/ui/**`
- `prototypes/iep-case-management/src/components/viz/**` (graph rendering — its own concerns)
- tests (`*.test.ts`, `*.test.tsx`)
- `*.stories.tsx` (if added)

Print routes (`**/print/**`) are exempt only for `@media print` adjustments; their app-screen styling still follows the contract.

## Adding to the contract

This doc changes when a new visual primitive is added (e.g. a `Tag` for non-status labels), when a token is added or retired, or when a new shared state (e.g. a global "draft mode" muted treatment) emerges across primitives.

Per-primitive prop changes go in [primitives.md](./primitives.md). Token value changes go in `tokens.ts` and `globals.css`. This doc holds the **rule about who is allowed to use them**.
