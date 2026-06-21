---
title: Templates
description: Mustache-style template renderer with per-audience body strings.
sidebar_position: 11
---

# Templates

Package: `@plugin/plugin-templates`
Source: `plugins/templates/`

The templates plugin owns template authoring and rendering. It
declares:

- the `templates` config section,
- the `templatesApiRef` — `render`, `preview`, `listIds`,
- the `templateFormattersExtensionPoint` — modules contribute body
  formatters.

Rendering is Mustache-style `{{path}}` interpolation. A template
carries per-audience body strings so the same template can speak
differently to different recipient sets.

The [templates markdown module](./templates-module-markdown.md)
contributes a markdown formatter to the formatters extension point.

## Why it ships

Templates is the small-but-typical example of "the plugin owns a
concept, and modules contribute behavior to it." The plugin owns
template lookup and rendering. Modules add new ways to render the
body — markdown, plain text, future renderers — without touching the
plugin.
