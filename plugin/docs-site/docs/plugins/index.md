---
title: Plugins
description: The plugins and modules that ship with the framework workspace.
sidebar_position: 1
sidebar_label: Overview
---

# Plugins

These plugins and modules ship with the workspace. They serve two
purposes: they truth-test the framework contract end-to-end, and they
are the starting point for real domain features.

For the generated source-of-truth inventory (extension points, API
refs, manifests), see
[Reference → Plugin inventory](../reference/generated/plugin-inventory.generated.md).

## Foundation plugins

These plugins prove the contract end-to-end with the smallest
surface possible. They are useful as reference shapes when you
scaffold your own.

| Plugin | Package | What it shows |
| --- | --- | --- |
| [Example](./example.md) | `@plugin/plugin-example` | The first plugin in the framework. One config section, one ApiRef, one extension point. |
| [Consumer](./consumer.md) | `@plugin/plugin-consumer` | The matching consumer. Consumes `gatesApiRef` from `plugin-example` AND contributes a renderer to its `gateRenderersExtensionPoint`. |

## Domain plugins

These plugins lift real product surfaces into the plugin model.

| Plugin | Package | Domain |
| --- | --- | --- |
| [Audiences](./audiences.md) | `@plugin/plugin-audiences` | Recipient sets defined by predicates, consumed by other plugins (messages, meetings) for broadcast targeting. |
| [Directory](./directory.md) | `@plugin/plugin-directory` | The people directory: list of individuals available for the dev persona switcher and (post-Tranche 4) the runtime people table. |
| [Meetings](./meetings.md) | `@plugin/plugin-meetings` | ARD lifecycle (13 states), PWN/consent/safeguards sub-flows, audit + realtime. xstate-backed state-machine registry. |
| [Meetings config](./meetings-config.md) | `@plugin/plugin-meetings-config` | Eight layered config sections (district, roles, factors, gates, pwn-fields, timelines, terminology, citations). |
| [Messages](./messages.md) | `@plugin/plugin-messages` | Threads, broadcasts, feed. Consumes audiences, templates, routing, personas, auth, scheduler. |
| [Personas](./personas.md) | `@plugin/plugin-personas` | Per-persona-kind label + author affordances. Consumed by every UI plugin that renders a label or gates a button by persona. |
| [Routing](./routing.md) | `@plugin/plugin-routing` | `event_type → [(audience, template)]` mapping. Consumes audiences + templates. |
| [Templates](./templates.md) | `@plugin/plugin-templates` | Template renderer plugin. Mustache-style `{{path}}` interpolation; per-audience body strings. Declares `templateFormattersExtensionPoint`. |

## Modules

| Module | Package | Extends |
| --- | --- | --- |
| [Audiences rights graph](./audiences-module-rights-graph.md) | `@plugin/audiences-module-rights-graph` | `audiences` — contributes `AudienceResolver` implementations using `@plugin/domain-rights` primitives. |
| [Templates markdown](./templates-module-markdown.md) | `@plugin/templates-module-markdown` | `templates` — contributes a markdown formatter to `templateFormattersExtensionPoint`. |

## Reading order

If you want a tour of the framework through real code:

1. Read [Example](./example.md) — the smallest viable plugin.
2. Read [Consumer](./consumer.md) — how a second plugin reaches the
   first one's API and extension point.
3. Skim [Templates](./templates.md) + [Templates markdown](./templates-module-markdown.md) — the plugin / module pair.
4. Skim [Messages](./messages.md) — the densest plugin that consumes
   most of the others.
