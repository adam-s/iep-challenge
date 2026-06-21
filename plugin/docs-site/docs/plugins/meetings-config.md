---
title: Meetings config
description: Eight layered config sections for the meetings domain.
sidebar_position: 7
---

# Meetings config

Package: `@plugin/plugin-meetings-config`
Source: `plugins/meetings-config/`

Meetings config owns the schemas — not the values — for eight layered
config sections used by the [meetings](./meetings.md) plugin:

- `district`
- `roles`
- `factors`
- `gates`
- `pwn-fields`
- `timelines`
- `terminology`
- `citations`

Per `DECISIONS.md` D-0022, federal / state / district inheritance
flows through the framework Resolver. This plugin only owns the
**schemas**. The values come from the host's layered config and are
merged with `.floor()` enforcement so a deployment cannot weaken a
federal baseline.

## Why it ships as its own plugin

Separating the schema package from the runtime package keeps the
runtime plugin from carrying eight schema definitions it does not
need at edit time. It also makes it possible to author a
deployment-specific module that contributes additional vocabulary —
new factors, new citations — without forking the runtime plugin.

## Related

- [Meetings](./meetings.md)
- [Configuration](../framework/configuration.md)
