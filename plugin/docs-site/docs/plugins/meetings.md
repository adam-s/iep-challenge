---
title: Meetings
description: ARD lifecycle, PWN/consent/safeguards sub-flows, audit + realtime.
sidebar_position: 6
---

# Meetings

Package: `@plugin/plugin-meetings`
Source: `plugins/meetings/`

The meetings plugin owns the ARD (Admission, Review, and Dismissal)
lifecycle. It is the densest plugin in the workspace and exercises
nearly every framework surface:

- a 13-state xstate state machine for the meeting lifecycle,
- sub-flows for PWN (Prior Written Notice), consent, and safeguards,
- audit emission on every transition,
- realtime topics for cross-tab notifications,
- server actions for every transition with declared policies.

It uses `StateMachineRegistry.createOrRestore` (per
`DECISIONS.md` D-0026) so a meeting's state survives a host restart.

## Why it ships

Meetings is the integration test for the framework's most complex
contract surfaces. If the state-machine registry, audit, realtime,
and the access-control graph hold under a 13-state machine with
guarded sub-flows, the framework is healthy.
