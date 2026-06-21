---
title: Messages
description: Threads, broadcasts, feed. The densest consumer plugin.
sidebar_position: 8
---

# Messages

Package: `@plugin/plugin-messages`
Source: `plugins/messages/`

The messages plugin lifts the threads, broadcasts, and feed surfaces.
It is the densest **consumer** plugin in the workspace — most of the
framework's cross-plugin seams are exercised here.

The plugin consumes:

- `audiencesApiRef` from [audiences](./audiences.md) — to resolve
  recipients of a broadcast,
- `templatesApiRef` from [templates](./templates.md) — to render the
  body string per audience,
- `routingApiRef` from [routing](./routing.md) — to look up which
  audience + template applies to an event type,
- `personasApiRef` from [personas](./personas.md) — to gate
  author-only affordances,
- `authApiRef`, `schedulerApiRef` from the services packages.

It owns its own tables, server actions, and pages, and emits audit
rows on every state transition.

## Why it ships

Messages is the integration test for the consumption side of the
framework. If every consumed ApiRef resolves, every consumed
extension point is read at the right time, and every audit and
realtime emission lands in the right channel, the framework's
many-to-one composition holds under realistic load.
