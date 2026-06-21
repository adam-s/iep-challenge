---
title: Reference graph
description: Generated Mermaid graph of plugin / module / service / package relationships.
sidebar_position: 2
---

# Reference graph

Generated from the current workspace source tree. Run `pnpm docs:generate` after plugin, module, API, or extension-point changes.

The graph groups packages by kind and renders the `extends` edges between
modules and their host plugins. Plugin-to-plugin `consumes` and
`contributesTo` relationships are listed in the tables below — they are
many-to-many and quickly turn a node graph into hairball.

```mermaid
flowchart TB
  direction TB
  subgraph plugins["plugins"]
    admin_provisioning["admin-provisioning"]
    audiences["audiences"]
    consumer["consumer"]
    directory["directory"]
    example["example"]
    meetings["meetings"]
    meetings_config["meetings-config"]
    messages["messages"]
    personas["personas"]
    routing["routing"]
    templates["templates"]
  end
  subgraph services["services"]
    _plugin_service_auth["@plugin/service-auth"]
    _plugin_service_cache["@plugin/service-cache"]
    _plugin_service_root_health["@plugin/service-root-health"]
    _plugin_service_scheduler["@plugin/service-scheduler"]
  end
  subgraph packages["packages"]
    _plugin_core["@plugin/core"]
    _plugin_runtime["@plugin/runtime"]
    _plugin_ui["@plugin/ui"]
  end
  subgraph domain["domain"]
    _plugin_domain_expression["@plugin/domain-expression"]
    _plugin_domain_rights["@plugin/domain-rights"]
  end
  subgraph apps["apps"]
    _plugin_host["@plugin/host"]
  end
  audiences_module_rights_graph -->|"extends"| audiences
  templates_module_markdown -->|"extends"| templates
```

## Consumes

A plugin or module that **reads** a sibling plugin's API ref.

| Package | Reads (API ref) |
| --- | --- |
| `consumer` | `gatesApiRef` |
| `messages` | `audiencesApiRef` |
| `messages` | `routingApiRef` |
| `messages` | `templatesApiRef` |
| `routing` | `audiencesApiRef` |
| `routing` | `templatesApiRef` |

## Contributes to

A plugin or module that **contributes** to a sibling plugin's extension
point.

| Package | Contributes to (extension point) |
| --- | --- |
| `audiences-module-rights-graph` | `audienceResolversExtensionPoint` |
| `consumer` | `gateRenderersExtensionPoint` |
| `templates-module-markdown` | `templateFormattersExtensionPoint` |

## Notes

- `extends` edges come from `defineModule({ extends })`.
- `consumes` and `contributesTo` labels use manifest identifiers when they can be detected statically.
- This page is a source inventory, not a replacement for `createHost()` validation.
