---
title: Project layout
description: Where the framework lives, where plugins live, and what each directory is for.
sidebar_position: 3
---

# Project layout

The repository follows the Backstage convention of keeping framework
code separate from domain code: `packages/` holds framework and
tooling, `plugins/` holds every domain plugin and module.

```text
plugin/
├── apps/
│   └── host/                    @plugin/host — Next.js composition root
├── packages/
│   ├── core/                    @plugin/core — contracts (refs, schema, ops)
│   ├── runtime/                 @plugin/runtime — registries, host services
│   ├── ui/                      @plugin/ui — primitives only (no domain UI)
│   ├── domain/                  @plugin/domain — pure domain logic
│   │   ├── expression/
│   │   └── rights/
│   └── services/                per-host services
│       ├── auth/
│       ├── cache/
│       ├── root-health/
│       └── scheduler/
├── plugins/                     every domain plugin + module
│   ├── audiences/
│   ├── audiences-module-rights-graph/
│   ├── messages/
│   ├── meetings/
│   └── …
├── docs-site/                   @plugin/docs-site — this Docusaurus site
├── scripts/                     pnpm new-plugin / new-module / inspect
├── eslint-rules/                custom ESLint rules (no-cross-plugin-imports, …)
├── __tests__/                   workspace-wide boundary tests
├── snapshots/                   iteration JPEGs (gitignored)
└── pnpm-workspace.yaml          apps/* + packages/** + plugins/* + docs-site
```

## What lives where

| Directory | Holds | Touch when … |
| --- | --- | --- |
| `apps/host/` | The Next.js composition root and a single catch-all route at `app/[[...path]]/page.tsx`. | Wiring a new plugin into the host's `plugins.ts`, changing how the host renders extensions, adjusting the catch-all dispatcher. |
| `packages/core/` | The contract package — `definePlugin`, `defineModule`, `createApiRef`, `defineServerAction`, schema combinators, ops. | Adding a new contribution shape that every plugin can reach. |
| `packages/runtime/` | Host-side registries, `createHost`, `activate`, `serverActionRegistry`, audit, realtime bus. | Changing how manifests are validated, how actions execute, how audit is written. |
| `packages/ui/` | Generic primitives only — buttons, inputs, layout. No domain content. | Adding a primitive used by ≥ 2 plugins. |
| `packages/domain/` | Pure domain logic with no framework dependency. | Implementing a reusable algorithm (e.g. rights graph traversal). |
| `packages/services/*` | Framework services consumed via API refs (auth, cache, scheduler, health). | Adding a host-wide capability that is not a domain. |
| `plugins/<name>/` | A single domain plugin: tables, server actions, pages, API refs, manifest. | All ordinary feature work. |
| `plugins/<host>-module-<name>/` | A module anchored to one host plugin. | Adding a contribution to an existing plugin's extension point. |
| `docs-site/` | This site. | Adding or editing framework documentation. |
| `scripts/` | Workspace tooling — `new-plugin.mjs`, `new-module.mjs`, `inspect.ts`. | Adjusting scaffolds or workspace introspection. |

## Module-resolution mode

The workspace uses TypeScript `moduleResolution: nodenext`. Workspace
packages import siblings with explicit `.js` extensions on relative
imports so the packages remain Node-runnable. The Next host uses
bundler-style imports without `.js`; the `next.config.mjs` Webpack
`extensionAlias` maps `.js` back to source for transpiled workspace
packages.

When you add a new file in a workspace package, confirm imports work in
both contexts (Vitest typecheck AND Next dev) before committing.

## Boundary rules

Cross-plugin imports are restricted to two seams:

- `@plugin/plugin-<other>/apiRefs` — the typed ApiRef surface.
- `@plugin/plugin-<other>/extensionPoints` — the typed extension-point
  surface.

Any other import from a sibling plugin is rejected by
`__tests__/boundary.test.ts` and the
`framework/no-cross-plugin-imports` ESLint rule. The rule keeps the
architecture from drifting under load.

## Next steps

- [Create a plugin](./create-a-plugin.md)
- [Create a module](./create-a-module.md)
