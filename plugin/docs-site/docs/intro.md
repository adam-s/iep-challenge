---
title: Platform documentation
description: Architecture and reference documentation for the plugin framework.
slug: /
sidebar_position: 1
sidebar_label: Overview
---

# Platform documentation

This is the documentation for a **plugin-first application framework**.
The host (`apps/host/`) is a thin Next.js shell. Everything user-facing is
delivered by **plugins** that register tables, server actions, API refs,
React components, and pages. Plugins never import one another directly —
they communicate through typed references the host binds at activation.

The model is inspired by [Backstage](https://backstage.io)'s plugin
architecture, adapted for a Next.js + SQLite + Drizzle stack.

## What lives here

The documentation is organized into four sections, matching how a
contributor typically reaches into the codebase:

1. [**Getting started**](./getting-started/index.md) — install, run, and
   scaffold a new plugin or module.
2. [**Architecture**](./architecture/index.md) — the concepts that
   underpin the system: plugins, modules, extension points, services,
   refs, and the host runtime.
3. [**Framework**](/framework/generated-index) — the contract surfaces a
   plugin author touches: server actions, state machines, realtime
   topics, audit, access control, configuration, testing.
4. [**Reference**](/reference/generated-index) — generated package
   inventory, reference graph, and API / extension-point lists.

If you only have five minutes, read
[The five concepts](./architecture/concepts.md) — that's the smallest
unit of vocabulary that lets the rest of the docs make sense.

## The shape in one diagram

```text
                ┌──────────────────────────────────────────┐
                │  apps/host  (Next.js — composition root) │
                │                                          │
                │   createHost({ plugins })                │
                │     ├─ validate manifests                │
                │     ├─ build registries                  │
                │     └─ activate plugins in topo order    │
                └──────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
   ┌─────────┐             ┌─────────┐             ┌─────────┐
   │ plugin  │             │ plugin  │             │ plugin  │
   │ A       │             │ B       │             │ C       │
   │         │             │         │             │         │
   │ tables  │             │ tables  │             │ tables  │
   │ actions │             │ actions │             │ actions │
   │ pages   │             │ pages   │             │ pages   │
   │ apiRefs │  ◄──refs──► │ apiRefs │  ◄──refs──► │ apiRefs │
   └─────────┘             └─────────┘             └─────────┘
```

## Regenerate reference pages

The reference pages under [Reference → Generated](/reference/generated-index)
are produced by walking the workspace source. Run the generator after any
manifest, API ref, extension point, or table change:

```shell
pnpm docs:generate
```

Build the docs site:

```shell
pnpm docs:build
```

Start the local docs server:

```shell
pnpm docs:start
```
