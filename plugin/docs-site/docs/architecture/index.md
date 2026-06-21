---
title: Architecture
description: The concepts that underpin the plugin framework.
sidebar_position: 1
sidebar_label: Overview
---

# Architecture

The framework is built around a small number of concepts that compose
into a runnable host. This section explains each concept once and
ties them to the contract surfaces a plugin author touches.

1. [The five concepts](./concepts.md) — plugin, module, ref,
   extension, activate.
2. [The four accessors](./accessors.md) — one ref, four execution
   contexts.
3. [Plugin model](./plugin-model.md) — manifest fields, contribution
   ownership, runtime context.
4. [Module model](./module-model.md) — what a module can and cannot
   declare, anchoring rules.
5. [Refs and registries](./refs-and-registries.md) — typed opaque
   references, the registries that bind implementations.
6. [Host runtime](./host-runtime.md) — `createHost`, validation,
   `activate()`.
7. [Naming conventions](./naming-conventions.md) — `create*` vs
   `define*`, `use*`, `getServer*`.

The architecture borrows the plugin model and ApiRef pattern from
[Backstage](https://backstage.io), adapted for a Next.js + SQLite +
Drizzle stack and trimmed to a single-domain codebase.
