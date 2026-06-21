---
title: Audiences rights graph (module)
description: AudienceResolver impls backed by @plugin/domain-rights primitives.
sidebar_position: 12
---

# Audiences rights graph (module)

Package: `@plugin/audiences-module-rights-graph`
Extends: `audiences`
Source: `plugins/audiences-module-rights-graph/`

A module that contributes `AudienceResolver` implementations into the
[audiences](./audiences.md) plugin's extension point. The resolvers
use the primitives from `@plugin/domain-rights`:

- `activeEdges` — the edges currently in scope for the principal,
- `requireEdge` — assert a specific edge or throw,
- `visibleObjectIds` — the set of object ids the principal can see.

Audience predicates are evaluated against a graph-edges set the
resolver builds from the principal's rights graph.

## Why it ships as a module

The rights-graph machinery is one of several possible audience
backends. Putting it in a module means a deployment that wants to
swap to a different backend (e.g. a flat allow-list, an external
directory) can do so by activating a different module against the
same audience extension point — no fork of the audiences plugin
required.
