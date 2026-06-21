---
title: Audiences
description: Predicate-defined recipient sets, consumed by messages and meetings.
sidebar_position: 4
---

# Audiences

Package: `@plugin/plugin-audiences`
Source: `plugins/audiences/`

The audiences plugin owns the concept of a **recipient set**. An
audience is defined by a predicate evaluated against a target — for
example, "every parent of a student in this caseload." Other plugins
(messages, meetings) consume audiences when they need to broadcast
or notify.

The plugin declares:

- the `audiences` config section,
- the `audiencesApiRef` (resolve members for an audience),
- an extension point for `AudienceResolver` implementations, allowing
  modules to add new predicate kinds.

The [audiences rights graph module](./audiences-module-rights-graph.md)
contributes `AudienceResolver` impls backed by the
`@plugin/domain-rights` primitives.

## Why it ships

Audiences are the Phase 6 truth test of the framework's
many-to-one extension surface. Resolvers come from many places — a
module here, a deployment-specific override there — and the
audiences plugin reads the aggregated set at evaluation time.
