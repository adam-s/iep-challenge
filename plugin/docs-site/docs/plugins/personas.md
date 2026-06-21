---
title: Personas
description: Per-persona-kind label and author affordances.
sidebar_position: 9
---

# Personas

Package: `@plugin/plugin-personas`
Source: `plugins/personas/`

The personas plugin owns the per-persona-kind label and author
affordances — `canAuthorThreads`, `canAuthorBroadcasts`, and any
other per-persona predicate the UI needs to gate a button.

It is consumed by every UI plugin that renders a persona label or
gates an affordance by persona kind.

## Why it ships as its own plugin

Persona vocabulary is workspace-wide. Keeping it behind a single
ApiRef means a label change or an affordance tightening happens in
one place, not in every UI surface that mentions a persona.

## Related

- [Access control](../framework/access-control.md)
- [Configuration](../framework/configuration.md)
