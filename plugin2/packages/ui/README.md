# @plugin/ui — the canonical visual primitives catalog

**Status:** This file is the contract. Every visual pattern that appears in 2+ surfaces lives here as a primitive. Plugin code that inlines a pattern that already exists below is design-system drift and must be replaced.

If you're about to write inline styling for one of the patterns listed below, **stop** and import the primitive instead. If you need a new pattern, add it here first with its visual contract, then build.

## Styling discipline (Pass 7, 2026-05-26)

Every primitive in this package now follows **CSS Modules per primitive**. The contract:

1. **One `.tsx` + one `.module.css` per primitive.** The CSS module owns the visual contract (padding, radius, color tokens, the role's typography). The TSX owns shape + props + data attributes.
2. **No inline `style={{ ... }}` for static styling.** Inline is reserved for genuinely-dynamic values — `Avatar`'s `fontSize` (scales with `size` prop), `StateTimeline`'s `paddingLeft` (depends on recursion depth), `DateTime`'s typography role binding (caller picks the role at runtime).
3. **No inline `style={typographyStyle("foo")}`.** Where a primitive's typography role is static (`Badge` is always meta, `WorkspaceCard.label` is always heading, `PageHeader.title` is always display), the role is bound in the CSS module — the call site just sets the class.
4. **Token references only.** Never literal hex / rgb. Every color reads from `var(--ui-*)` declared in `tokens.css`.
5. **`Text`'s `style` is narrowed to layout properties** (margin, max-width, alignment, ellipsis-related). Typography axes (font-size, weight, leading, color) are role-driven; change the role, not the style. `Text` also accepts a `className` for layout-only CSS-module classes when the parent's grid needs to participate.
6. **Per-tone, per-variant CSS classes — not props that map to inline.** Avatar's 5 tones are 5 classes; Badge's 6 tones are 6 classes; KeyValueField's 3 variants are picked via `data-component-variant` attribute selector.

Drift this discipline catches: per-callsite font-size literals, per-callsite color tweaks, two surfaces using "almost the same" padding, "ghost" variants in `Button` that never existed.

---

## Inventory

| Primitive | What it is | Where to inline-style is forbidden |
|---|---|---|
| **`Avatar`** | Colored circle with initials. 5 tones (accent / warn / info / success / muted). Pure visual; callers map domain concepts (persona kind, audience type) → tone. | Anywhere a person, party, or persona is visually represented as a small initial-circle. |
| **`Eyebrow`** | Small letter-spaced label (sentence case, weight 600, 5 tones — default / muted / subtle / warn / info). Sits above titles, on section labels, on key-value labels. | Anywhere you'd write `letter-spacing: 0.04em; font-size: 11px; font-weight: 600`. |
| **`KeyValueField`** | `Eyebrow` label stacked above a value. `mono` and `prose` variants. The canonical legal-DMS profile field. | Anywhere ProfilePane / Important Dates / a body renderer renders a label + value pair. |
| **`Button`** | Interactive action affordance. 3 variants — primary (solid accent), secondary (outline), danger (outline + danger text). Typography role bound at the primitive level. | Anywhere a button or button-shaped link renders. Wrap an `<a>` if you need link semantics with button styling. |
| **`PageHeader`** | Sticky page-header strip — eyebrow + h1 + (optional) subtitle + (optional) right-aligned action + (optional) `leading` (avatar) slot + (optional) `metaLine` (badges) + (optional) `breadcrumb` (rendered BELOW the title). | Anywhere a page's top header renders. The breadcrumb belongs HERE, not as a PageShell slot. |
| **`PageShell`** | The one outer container every page wraps in. Owns the `flex 1` shape, `overflow: hidden` lock, and a body slot with `scrollableBody` opt-out for multi-column layouts. | Anywhere a page renders an outer `<main>` / `<div>` with bespoke flex column styling. |
| **`Badge`** | Small rounded colored label (Draft / Sent / Final / etc.). 6 tones (info / warn / accent / success / muted / danger). Meta typography bound at the primitive level. | Anywhere a document state, kind tag, or short status label renders. Replaces the bespoke StatusPill pattern. |
| **`MessageBubble`** | Avatar + author + role + timestamp + body + optional footer slot. Used by thread bubbles and comment bubbles. Unread accent left-border, surface / canvas-soft background variants. | Anywhere a single message renders in a thread. |
| **`PersonChip`** | Avatar + name + role row (or a compact pill variant). Structural `PartyLike` interface — callers from any plugin can pass their party shape. | Anywhere a person row appears (matter team, recipients, author chips). |
| **`WorkspaceCard`** | Bordered card with a label header (optional count + action slot) and a body. The canonical card shape across legal-DMS surfaces. Typography roles bound at the primitive. | Anywhere a section needs a labeled bordered card. |
| **`RightRail`** | 320px right column, canvas-soft bg, sticky-scroll behavior. Used by matter shell + document page. | Anywhere a secondary metadata / activity rail renders. |
| **`MetadataColumn`** | 360px right column, transparent bg (cards stack as their own backgrounds). Used by document page. | Anywhere a document right-side metadata column renders. |
| **`StateTimeline`** | Vertical timeline of state-machine events. 5 statuses (done / active / future / terminal / denied). Builders live per-plugin; primitive only paints. | Anywhere a document lifecycle renders as a chronology. |
| **`Text`** | Role-binding text primitive. Narrow `style` slot for layout; `className` for module-CSS layout classes. Use `role="meta"` / `body-row` / `prose` etc. instead of literal `fontSize`. | Anywhere you'd otherwise write `<span style={{ fontSize: 12, color: "var(--ui-muted)" }}>`. |
| **`DateTime`** | Semantic `<time>` element. Formats: `datetime` / `date` / `day` / `time` / `relative` / `iso`. Tabular numerals on by default. | Anywhere a date or time renders. Replaces the five inline date formatters that existed pre-audit. |
| **`Breadcrumb`** | Back-trail navigation strip with "›" separator. Rendered inside `PageHeader.breadcrumb`. | Anywhere a parent trail renders. |
| **`PageBlueprint` / `NavItemBlueprint` / `PageHelpBlueprint`** | Framework extension blueprints (not visual). Used in plugin manifests' `contributes.extensions`. | n/a — these are framework primitives. |

## Tone vocabulary

Tones map to design tokens defined in `src/tokens.css`. Use them by name, not by color value.

| Tone | Token (bg / fg) | Domain usage hint |
|---|---|---|
| `accent` | `--ui-accent-soft` / `--ui-accent-deep` | Student identity, "you" affordances |
| `warn` | `--ui-warn-soft` / `--ui-warn` | Family, deadlines, things that need attention |
| `info` | `--ui-data-soft` / `--ui-data` | Staff (CM / SPED / gen-ed teachers), informational dates |
| `success` | `--ui-success-soft` / `--ui-success` | Evaluators, related-service providers, completed states |
| `muted` | `--ui-canvas-soft-2` / `--ui-ink-soft` | Administrators, auditors, fallback / inactive |
| `subtle` | (text-only) `--ui-subtle` | Day eyebrows in feeds, timestamps, low-priority meta |
| `default` | (text-only) `--ui-ink-soft` | Generic body-adjacent labels |

## When to add a new primitive

1. **Rule of three.** A pattern lives inline in 1 file. Second use, copy it. Third use, lift it here.
2. **Or: pre-spec a primitive when a Pattern doc names it.** If `matter-workspace.md` names `MatterIdentityStrip` as a primitive, write it once and put it here even on first use — the pattern is the contract.
3. **Document the rule that prevents inlining.** Every primitive's docstring includes a "do NOT inline" warning naming the visual patterns it absorbs.

## When to lift further (plugin → here)

Plugin-local primitives stay in `plugins/<name>/src/components/` until a SECOND plugin needs them. Then they lift to `packages/ui/src/primitives/`. Examples:

- `DocumentRow` lives in `matter-workspace` — single plugin today. Lift the moment the first document-type plugin (PWN / Lesson / Eval) ships and needs to render its own list view.
- `ActivityFeed` lives in `matter-workspace` — same. Lift when a second feed surface (district-level, person-level) needs the avatar-led day-grouped pattern.
- `RecipientPicker` / `DocumentPicker` live in `messages` — same. Lift when a second composer (forms, recipient pickers in other plugins) needs the chip-input + popover shape.

## Anti-patterns

- **Don't inline `<span style={{ letterSpacing: "0.04em", fontSize: 11, fontWeight: 600, color: "var(--ui-muted)" }}>` — that's `<Eyebrow>`.**
- **Don't inline a colored circle with initials.** That's `<Avatar>`.
- **Don't inline `style={typographyStyle("…")}`** on a callsite that has a static role. The role belongs in the primitive's CSS module.
- **Don't reinvent button variants** with per-callsite background/color combinations. Use `<Button variant="…">`.
- **Don't hardcode hex colors in JSX.** Use the tokens defined in `tokens.css` (e.g. `var(--ui-accent)`). The `framework/no-hex-in-jsx` ESLint rule enforces this.
- **Don't pre-add unused variants or sizes** to a primitive. Add when a real second use forces the variant.

## Open items (catalog incompleteness, to fix when forced)

- `Button` has no `size` prop — single size only. Add small when a real surface needs it.
- `Avatar` has no rectangular variant for matter / document avatars. Add when needed.
- No `Link` primitive. Plain `<a>` with the per-page accent-deep class works for now. Lift if styled-link conventions emerge.
