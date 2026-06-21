---
title: Templates markdown (module)
description: Markdown formatter for the templates plugin.
sidebar_position: 13
---

# Templates markdown (module)

Package: `@plugin/templates-module-markdown`
Extends: `templates`
Source: `plugins/templates-module-markdown/`

A module that contributes a markdown formatter to
[templates](./templates.md)' `templateFormattersExtensionPoint`. The
formatter converts a template body's Markdown — bold, italic, code,
lists, links — to a minimal HTML string.

## Why it ships as a module

The templates plugin owns template authoring and rendering. The
**format** of the body is a separable concern: one deployment may
want Markdown, another Plain text, a third a custom DSL. Putting
each format behind its own module means the templates plugin does
not depend on any one rendering library, and a deployment activates
exactly the formatters it needs.
