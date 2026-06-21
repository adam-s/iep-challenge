---
title: Routing
description: event_type → [(audience, template)] mapping.
sidebar_position: 10
---

# Routing

Package: `@plugin/plugin-routing`
Source: `plugins/routing/`

The routing plugin maps an `event_type` to a list of `(audience,
template)` tuples — "when this kind of thing happens, render this
template for that audience." It owns the `routing` config section
and the `routingApiRef`.

The plugin consumes:

- `audiencesApiRef` from [audiences](./audiences.md) — to resolve
  audience membership at routing time,
- `templatesApiRef` from [templates](./templates.md) — to render the
  template body per audience.

## Why it ships

Notification, broadcast, and event-fan-out flows need a place where
the "who hears about what" mapping lives. Putting that mapping in
config behind an ApiRef means the mapping is editable per deployment
without changing code in the emitting plugin.
