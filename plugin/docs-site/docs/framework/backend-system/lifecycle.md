---
title: Lifecycle
description: Host validation and activation phases.
sidebar_position: 3
---

# Lifecycle

The host lifecycle has two phases.

## Validation phase

`createHost()` validates manifests and constructs immutable reference data. It
checks duplicate plugin ids, unresolved API refs, unresolved extension points,
module anchoring, table collisions, server-action collisions, and
access-control graph consistency.

Validation must halt before activation when the graph is inconsistent.

## Activation phase

`activate()` registers pure contribution data, builds plugin-scoped contexts,
and calls each plugin's `activate()` function.

Activation order uses API-ref `consumes` edges. Extension-point contributions do
not create ordering edges, so owners should not assume the full contribution set
is available inside their own `activate()` body.

## Post-activation reads

Owners that need a complete extension-point set should read lazily after
activation, such as during the first server action or through host-level glue
after `activate()` completes.
