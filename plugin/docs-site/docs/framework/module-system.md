---
title: Module system
description: How modules extend one plugin through declared extension points.
sidebar_position: 4
---

# Module system

A module is a contribution package anchored to one host plugin. It is created
with `defineModule()` and declares `extends: "<host-plugin-id>"`.

## Contract

Modules are not free-floating plugins. A module must:

- Declare the host plugin it extends.
- Be installed with that host plugin.
- Contribute only to extension points owned by that host plugin.

This mirrors the Backstage-style module model while staying narrow enough for a
single-developer codebase.

## When to use a module

Use a module when the extension belongs to an existing plugin's extension
surface.

Examples:

- A rights-graph module contributes audience resolvers to the audiences plugin.
- A markdown module contributes template formatters to the templates plugin.
- A deployment-specific module contributes access-control vocabulary to the
  access-control plugin.

Use a top-level plugin instead when the package owns a domain, storage, server
actions, or user-facing navigation.
