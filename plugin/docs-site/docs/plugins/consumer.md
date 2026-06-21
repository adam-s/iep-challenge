---
title: Consumer
description: The second example plugin — consumes an ApiRef and contributes to a sibling extension point.
sidebar_position: 3
---

# Consumer

Package: `@plugin/plugin-consumer`
Source: `plugins/consumer/`

The second example plugin. It exercises the cross-plugin contract
from the other side of the seam:

- **Consumes** `gatesApiRef` from `@plugin/plugin-example`.
- **Contributes** a renderer into `gateRenderersExtensionPoint` —
  also owned by `@plugin/plugin-example`.

Between [`example`](./example.md) and `consumer`, every cross-plugin
seam is exercised at least once: an ApiRef read and an
extension-point contribution.

## Why it ships

To prove the contract symmetrically. A working `example` plugin
without a `consumer` plugin proves only that the contract compiles.
With `consumer`, the contract runs: a plugin imports
`@plugin/plugin-example/apiRefs`, calls `useApi(gatesApiRef)` (or
`ctx.api.get(gatesApiRef)`), and contributes to a sibling extension
point — exactly the shape every real plugin will follow.
