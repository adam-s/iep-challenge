# plugin/

A plugin-first application framework. Backstage-inspired plugin
model, adapted for a Next.js + SQLite + Drizzle stack.

This directory is **isolated from the rest of the repo**. Nothing in
`apps/`, `packages/`, or other top-level directories of the parent
monorepo is referenced. The package namespace is `@plugin/*` (no
overlap with `@iep/*`).

## Read first

- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — five-minute onboarding
  for new plugin / module authors. The five concepts, four
  accessors, scaffolder usage, page registration, database tables,
  the hard rules.
- [`DECISIONS.md`](./DECISIONS.md) — append-only audit log of every
  judgment call made during the build. Numbered entries; the
  rationale + reversibility for every fork.
- [`../temp/plugin-api-contract.md`](../temp/plugin-api-contract.md)
  — the canonical API contract (five concepts, four accessors, two
  factories, canonical refs).
- [`../temp/ROADMAP.md`](../temp/ROADMAP.md) — phase + tranche
  status (gitignored alongside the rest of `temp/`).

## Quick reference

```bash
cd plugin/

pnpm install                              install workspace deps
pnpm typecheck                            tsc on root + per-package
pnpm test                                 vitest run
pnpm lint --max-warnings 0                eslint strict

pnpm test:watch                           vitest in watch mode

pnpm new-plugin <name>                    scaffold a new plugin
pnpm new-module <host> <name>             scaffold a new module

pnpm --filter @plugin/host dev            boot the host
pnpm --filter @plugin/host snapshot       capture route JPEGs
```

## Layout

Backstage-mirrored: `packages/` is framework + tooling only;
`plugins/` holds every domain plugin and module.

```
plugin/
├── README.md                       this file
├── CONTRIBUTING.md                 5-minute author onboarding
├── DECISIONS.md                    append-only judgment-call log
├── package.json                    workspace root
├── pnpm-workspace.yaml             apps/* + packages/** + plugins/*
├── tsconfig.base.json              strict TS settings
├── eslint.config.js                ESLint 9 flat config + 3 custom rules
├── eslint-rules/                   framework/no-cross-plugin-imports,
│                                   framework/no-hex-in-jsx,
│                                   framework/explicit-component-return
├── scripts/                        pnpm new-plugin / new-module heredocs
├── __tests__/                      workspace-wide boundary + contribution tests
├── snapshots/                      iteration JPEGs (gitignored)
├── apps/
│   └── host/                       @plugin/host — Next.js composition root
│                                   (single catch-all at app/[[...path]]/page.tsx)
├── packages/
│   ├── core/                       @plugin/core — contracts (refs, schema, ops)
│   ├── runtime/                    @plugin/runtime — registries, host services
│   ├── ui/                         @plugin/ui — primitives only (Backstage
│                                   core-components mirror); no domain UI
│   ├── domain/                     @plugin/domain — pure domain logic
│   └── services/                   per-host services
│       ├── auth/                   @plugin/service-auth
│       ├── cache/                  @plugin/service-cache
│       ├── root-health/            @plugin/service-root-health
│       └── scheduler/              @plugin/service-scheduler
└── plugins/                        every domain plugin + module
    ├── audiences/                          (@plugin/plugin-audiences)
    ├── audiences-module-rights-graph/      (@plugin/audiences-module-rights-graph)
    ├── consumer/                           …
    ├── directory/
    ├── example/
    ├── meetings/
    ├── meetings-config/
    ├── messages/
    ├── personas/
    ├── routing/
    ├── templates/
    └── templates-module-markdown/
```

## Status

The phased build is complete. Subsequent work — every numbered
fork, deferral, and architectural reversal — is recorded in
[`DECISIONS.md`](./DECISIONS.md); per-tranche status lives in
[`../temp/ROADMAP.md`](../temp/ROADMAP.md). For an at-a-glance
read on what works today: `pnpm typecheck && pnpm test && pnpm
lint --max-warnings 0` is the workspace's health check.
