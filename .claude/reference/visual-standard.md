# Visual standard

Every shipped surface in `apps/` must look like a finished product, not a wireframe. Polish is part of the lift, not a follow-up.

## Design source of truth — `prototypes/iep-app-shells/`

`prototypes/iep-app-shells/` is the canonical visual reference for `apps/web`. It's the only prototype on the monorepo's stack (Radix Themes + Tailwind v4 + Geist), so lifts are direct.

Before designing or polishing any `apps/` surface, look at the closest equivalent in `iep-app-shells`:

- **Elements + components** — buttons, cards, badges, status pills, queue rows, dashboard tiles, monitoring strips, signer barriers, audit-log rendering. If `iep-app-shells` has it, copy the composition into `apps/` (translate `next/link` paths, swap data sources, keep the structure).
- **Design language** — typography rhythm, color application (indigo accent only on decision affordances, status colors only on status signals), spacing scale.
- **Visual communication** — how a queue item presents, how a transition guard surfaces, how status moves through a Pipeline strip, how empty states read.

`prototypes/iep-app-shells/LIFT-INVENTORY.md` is the per-route triage (lift-ready / lift-after-polish / replace-existing / prototype-only / cut). Read the inventory row first — it names OBL refs, paradigm anchor, framing questions.

When `iep-app-shells` doesn't have something but the other prototypes (`iep-case-management`, `iep-assessment`, `iep-ard-lifecycle`, `iep-rights-graph`) do, lift the *idea* but rewrite the implementation in the Themes stack — those prototypes are on Base UI and the translation isn't free.

If a surface needs a primitive `@iep/ui` doesn't have yet, the iteration adds it to `@iep/ui` (Radix Themes-based) before the surface lands. Don't inline shadcn-style components in app routes.

## The aesthetic — Editorial Minimalism (Linear)

One family, committed. Reference: [linear.app](https://linear.app), [vercel.com/dashboard](https://vercel.com/dashboard), [radix-ui.com/themes](https://www.radix-ui.com/themes), and most directly **`prototypes/iep-app-shells/`**.

- **Canvas:** near-white, slight cool cast (`#fcfcfd`). Cards pure white (`#ffffff`).
- **Ink:** near-black with cool cast (`#0f0f14`). Muted ink (`#6b7280`). Hairlines (`#e7e7ec`).
- **Accent:** Linear's indigo `#5e6ad2`. One accent, used decisively — primary actions, focus rings, key data tokens. Never the chrome.
- **Type:** **Geist Sans** for headings and body, **Geist Mono** for tabular numbers and code. Headings larger and tighter than the AI default (hero ≥32px, tight tracking). No Inter. No Roboto. No Arial.
- **Density:** generous (Linear-grade) horizontal padding; tight vertical rhythm. Bigger gaps between page sections than inside cards.
- **Depth:** very subtle. One-pixel hairline borders, shadows barely visible at rest. Hover lifts the tint, not the shadow.

## The Anthropic frontend-aesthetics rules

From the [Claude Cookbook — Prompting for Frontend Aesthetics](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics):

> You tend to converge toward generic, "on distribution" outputs. In frontend design, this creates the "AI slop" aesthetic. Make creative, distinctive frontends that surprise and delight.
>
> - **Typography:** distinctive choices, not Arial/Inter. *(This repo: Geist Sans / Geist Mono.)*
> - **Color & Theme:** cohesive aesthetic, CSS variables. Dominant colors with sharp accents outperform timid, evenly-distributed palettes.
> - **Motion:** animations for effects and micro-interactions, CSS-only preferred. One well-orchestrated page load > scattered micro-interactions.
> - **Backgrounds:** atmosphere and depth, not solid colors. Layer CSS gradients, geometric patterns, contextual effects.
>
> **Avoid:** Inter/Roboto/Arial/system fonts, purple-gradients-on-white, predictable layouts, cookie-cutter design.

## AI-slop fingerprints — never use

- Inter font (the AI-default). Use **Geist** instead.
- Teal `#16d5e6` accent. Use Linear indigo `#5e6ad2`.
- Three-column feature grid as hero. We have a hero, not a feature menu.
- Cards nested more than two levels.
- Identical card chrome for every tile (cards must vary in size by importance).
- Blink animations, pulse dots.
- Generic Lucide icons everywhere. Use them sparingly, only when they pay rent.
- Empty state "No X yet." without an icon, illustration, or copy with personality.

## Design system

`packages/ui` is built on **[Radix Themes](https://www.radix-ui.com/themes/docs)** (`@radix-ui/themes`). Apps wrapped in a `<Theme>` provider. Theme config fixed: `accentColor="indigo" grayColor="slate" radius="medium" scaling="100%"`. Do not change without re-reading.

Pages compose Themes primitives (`Card`, `Button`, `Heading`, `Text`, `Flex`, `Grid`, `Badge`, `Box`) directly, or via thin re-exports in `@iep/ui`.

- Radix **Primitives** (`@radix-ui/react-*`) is the unstyled accessibility layer underneath. Use via Themes; reach for it directly only when Themes doesn't cover the case.
- shadcn-style hand-rolled primitives are deprecated. Don't introduce new ones in `packages/ui`.

## Wireframe smell test (fail-on-any)

A surface fails to ship if:

- Inter, Roboto, or system fonts are loaded
- The page is pure white with no canvas tone, no depth, no atmosphere
- Every card has the same chrome and the same size
- Empty state is "No X yet." without icon, copy with personality, or primary action
- Headings are not visibly larger and tighter than body
- No accent color anywhere above the fold
- The page would look at home in a 2010 admin panel
