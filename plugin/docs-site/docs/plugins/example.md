---
title: Example
description: The smallest viable plugin — one config section, one ApiRef, one extension point.
sidebar_position: 2
---

# Example

Package: `@plugin/plugin-example`
Source: `plugins/example/`

The first plugin in the framework. It exists to prove the contract
end-to-end with the smallest surface that exercises each shape:

- one **config section** (`example`)
- one **ApiRef** (`gatesApiRef`) that other plugins consume
- one **extension point** (`gateRenderersExtensionPoint`) that other
  plugins contribute renderers into

The example plugin is the natural reading order for a new
contributor. It is a useful reference shape when you scaffold your
own plugin; see [Create a plugin](../getting-started/create-a-plugin.md).

## Why it ships

Every framework contract needs a minimum-viable witness. The example
plugin is that witness. If the framework's plugin / module /
extension-point machinery is healthy, this plugin runs.
