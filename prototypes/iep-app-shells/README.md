# iep-app-shells

A motif catalog — 44 routes across six categories — built to ground decisions about which dashboard motifs lift into `apps/web`.

This is **not** a shipped application. It is a garden of rooms in the project's committed aesthetic (Editorial Minimalism, Radix Themes + Geist, Linear indigo). Walk through to evaluate.

## Run

```sh
# from repo root, the workspace already includes this prototype
pnpm install

# from this directory
pnpm dev          # next dev -p 3010
pnpm typecheck    # tsc --noEmit
pnpm snapshot     # Playwright walks every route, writes JPEGs + summary.json
```

Visit <http://localhost:3010>.

## Surface inventory

| Category | Routes |
|---|---|
| App-shell | `/mail` `/chat` `/kanban` `/forms` (+ 3) `/calendar` `/files` |
| Dashboards | `/dashboards/{overview,analytics,ops,pipeline}` |
| Monitoring | `/monitoring` `/monitoring/[id]` `/monitoring/probe` `/monitoring/tier-review` — translated from the Dalfin ICU motif (caseload grid · wired probes · live measurement · tier decisions) |
| Records | `/students/[id]` `/families/[id]` `/settings` `/profile` |
| Thresholds | `/sign-in` `/sign-up` `/welcome` `/access-denied` + `not-found` + `error` |
| Gallery (primitives) | `/gallery` + 14 sub-routes |
| Compositions (layouts) | `/compositions` + 6 sub-routes |

The full list and the seed route is in `scripts/snapshot.mjs`.

## Foundation

Same scaffolding as `apps/web`:

- Next.js 16 (app router, async `params` / `searchParams`).
- Radix Themes (`<Theme accentColor="indigo" grayColor="slate" radius="medium" scaling="100%" panelBackground="solid">`).
- Geist Sans / Geist Mono via `next/font/google`.
- Tailwind v4 via `@tailwindcss/postcss`; tokens come from `@iep/ui/styles.css`.
- Workspace package: `@iep/ui` (via `workspace:*`); no DB, no `@iep/data`.

Surfaces compose Radix primitives directly. `@iep/ui` re-exports are available but not required — the prototype's job is breadth, not promotion. When the third call site of an inline pattern appears, promote then.

## Sample data

`src/lib/sample-data/` — typed fixtures, one file per domain. Mock student data per the CLAUDE.md ethics line: fabricated first names + initial only, no addresses, no real DOBs. Plain-language throughout — verbatim regulation text is reserved for `DisclosureCard.citation` in the real apps; nothing here leaks.

## Two route groups

- `(app)/` — wrapped by `AppShell` (sidebar + topbar).
- `(auth)/` — bare layout. Sign-in, sign-up, welcome, access-denied.
- `not-found.tsx` and `error.tsx` at the root — bare as well.

## Snapshot

`pnpm snapshot --label=baseline` walks every route at 1440×900, captures fold + full JPEGs, records console errors, and probes for Inter font / legal-leakage in chrome. Output: `.snapshots/<label>/`.

## Open question

Which surfaces lift into `apps/web` first — and which stay reference-only. Decide after a walk-through.
