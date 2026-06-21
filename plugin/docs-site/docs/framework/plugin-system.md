---
title: Plugin system
description: Plugin manifests, contribution ownership, and runtime context.
sidebar_position: 3
---

# Plugin system

A plugin is a domain-owned contribution unit. It declares the capabilities it
owns in a manifest and receives a scoped runtime context during activation.

## Manifest

Plugins are created with `definePlugin()`. The manifest contains:

- `id`, the stable plugin id.
- `version`, the plugin version.
- `contributes`, the surfaces owned by the plugin.
- `consumes`, API refs the plugin reads.
- `activate`, the optional runtime initialization function.

## Contribution ownership

The plugin that contributes a surface owns that surface. Ownership is enforced
at validation time and again at runtime where a scoped context is available.

Examples:

- A plugin can register only API refs in its own `contributes.apiRefs`.
- A plugin can publish only realtime topics it owns.
- A plugin can spawn state machines only for its own qualified machine names.
- A plugin can emit only declared audit channels, excluding framework-reserved
  channels.

## Cross-plugin work

Cross-plugin work should go through one of these paths:

- API refs for service-style reads.
- Extension points for many-to-one contributions.
- Server actions for policy-gated mutations.
- Realtime topics for fire-and-forget notifications.

Avoid direct imports of another plugin's mutable state.
