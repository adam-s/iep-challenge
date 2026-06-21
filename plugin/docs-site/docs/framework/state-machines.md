---
title: State machines
description: Plugin-owned xstate state machines.
sidebar_position: 9
---

# State machines

State machines model long-lived domain transitions: eligibility,
evaluation pipelines, IEP lifecycle, document review. The engine is
[xstate v5](https://stately.ai/docs/xstate). The framework wraps each
plugin contribution in an actor, exposes a registry of qualified
names, and gates transitions through the same access-control surface
server actions use.

## Contribute a machine

A plugin owns the machines for its domain. Define one with
`defineStateMachine`:

```ts
// plugins/messages/src/stateMachines.ts
import { createMachine } from "xstate";
import { defineStateMachine } from "@plugin/core";

const conversationMachine = createMachine({
  id: "conversation",
  initial: "active",
  states: {
    active: { on: { ARCHIVE: "archived" } },
    archived: { on: { RESTORE: "active" } },
  },
});

export const conversation = defineStateMachine({
  name: "conversation",
  machine: conversationMachine,
});
```

Add it to the plugin manifest:

```ts
contributes: {
  stateMachines: { conversation },
}
```

The host qualifies the machine as `${pluginId}.${name}` —
`messages.conversation` in this example.

## Two valid shapes

A plugin can contribute either:

- a bare `AnyStateMachine` value (the result of xstate's
  `createMachine`) — the host uses the machine's internal `id` as the
  local name, or
- a `StateMachineSpec` with explicit `name` + `machine` — when the
  plugin wants to expose the machine under a name decoupled from
  xstate's internal id.

`defineStateMachine` is the convenience factory for the second form.

## Server-action context

The state machine registry is reachable from a server-action handler
through `ctx.stateMachines`:

```ts
async handler(input, ctx) {
  const actor = ctx.stateMachines.start("messages.conversation", {
    input: { /* initial context */ },
  });
  actor.send({ type: "ARCHIVE" });
  return actor.getSnapshot().value;
}
```

Transitions are guarded by the action's `policy`. A user who is not
allowed to call the action never reaches `stateMachines.start`.

## Why xstate

The framework deliberately did not write a custom transition engine.
xstate is widely used, well-typed, and has a snapshot model the
registry can store and replay. The framework's contribution is the
qualified-name registry, the actor lifecycle inside the server-action
context, and the audit emission on transition — not the state-chart
algebra.

## Next steps

- [Server actions](./server-actions.md)
- [Audit](./audit.md)
