---
title: Installation
description: Workspace requirements and install steps.
sidebar_position: 2
---

# Installation

The workspace is a pnpm monorepo under `plugin/`. Everything you need
to run, build, test, lint, and document the framework lives inside that
directory.

## Requirements

- **Node.js** ≥ 20. (See `package.json` `engines` for the pinned floor.)
- **pnpm** ≥ 10. The repo pins `packageManager: pnpm@10.x` and uses
  workspace protocol.
- **macOS or Linux.** The dev path has been exercised on both; Windows
  is not blocked but is not part of the regular test loop.

No database server is required. The default store is a single SQLite
file at `apps/host/.data/plugin_host.sqlite`. No Docker, no port, no
container runtime.

## Install

```shell
cd plugin/
pnpm install
```

`pnpm install` resolves every workspace package via `workspace:*` and
warms the lockfile. There is no separate build step before the
workspace is usable — `pnpm typecheck`, `pnpm test`, and `pnpm lint`
work directly from source.

## Workspace health check

```shell
pnpm typecheck && pnpm test && pnpm lint --max-warnings 0
```

All three should pass on a fresh clone. Treat a red baseline as a stop
condition for new work — fix it before starting an iteration.

## Optional: docs site

The docs site is its own workspace package, `@plugin/docs-site`. It is
not required to run the host but is wired into the same install.

```shell
pnpm docs:generate    # regenerate /reference pages from source
pnpm docs:build       # produce the static site under docs-site/build/
pnpm docs:start       # local docs dev server
```

## Next steps

- [Project layout](./project-layout.md)
- [Create a plugin](./create-a-plugin.md)
