---
title: Server actions
description: Policy-gated mutations with declared deps, target shape, and audit.
sidebar_position: 8
---

# Server actions

A server action is the framework's mutation surface. Every state
change a client triggers — from a button click to a form submit —
goes through a server action so the host can enforce input
validation, dependency injection, access-control policy, and audit
in one place.

## Shape

```ts
import { defineServerAction } from "@plugin/core";
import { messagesApiRef } from "../apiRefs.js";
import { c } from "@plugin/core";

export const sendMessage = defineServerAction({
  name: "send",
  deps: { messages: messagesApiRef },
  policy: "messages.canSendInConversation",
  targetShape: {
    conversationId: c.string(),
  },
  validateInput(raw): SendMessageInput {
    return sendMessageSchema.parse(raw);
  },
  async normalize(input, ctx) {
    return { conversationId: input.conversationId };
  },
  async handler(input, ctx) {
    return await ctx.deps.messages.send(input);
  },
});
```

The action is contributed by the owning plugin's manifest:

```ts
contributes: {
  serverActions: { send: sendMessage },
}
```

The host qualifies the action's name as `${pluginId}.${name}` —
`messages.send` in this example.

## Field reference

### `name`

Local action name. Qualified by the host with the owning plugin's id.

### `ref` (optional)

A typed `ActionRef<I, O>` if the action is exposed to client code via
`useServerAction(ref)`. The registry verifies that
`ref.id === ${pluginId}.${name}` so the ref and the wire identifier
agree.

### `deps`

A map of API refs the action needs at call time. The host resolves
each ref through its ApiRegistry before invoking the handler; the
resolved bag arrives as `ctx.deps`. Every ref listed here must also
appear in the plugin's manifest `consumes: [...]`.

### `policy`

The access-control posture. Either:

- a **named policy id** matching a contributed `PolicyDef.id` — the
  registry looks up and evaluates the named policy at call time, or
- an explicit **`{ kind: "open", reason }`** for actions that are
  intentionally unprotected. The reason is part of the action's
  audit posture.

`policy` is **TS-required**. The framework refuses a
`defineServerAction` call that does not declare a posture — silent
omission is the failure mode this rule prevents.

### `targetShape`

The static shape of the target bag the policy expression references
via `$target.<field>`. The boot validator cross-checks every
expression against this map; an unknown path halts startup.

For actions whose input already carries the canonical resource ids,
`targetShape` matches the input's id fields. For actions whose input
carries a child id but the policy needs the parent, declare both in
`targetShape` and resolve via `normalize`.

### `normalize` (optional)

`(input, ctx) → target bag`. Runs after `validateInput` and before
policy evaluation; lets actions project parent ids from child inputs
(e.g. `pwnId → meetingId`) before the policy sees `$target`. When
omitted, the action's input itself is the target bag — it must
structurally satisfy `targetShape`.

### `validateInput`

Per-call input validator. Returns the typed input or throws. Use a
schema (`c.object({...})`) or any function that narrows `unknown` to
`I`.

### `handler`

The actual work. Receives the validated input plus a
`ServerActionContext` exposing `logger`, `config`, `auditor`, `db`,
`api`, `deps`, `stateMachines`, `realtime`, `ops`, and the resolved
principal.

## Execution pipeline

The host runs every server action through the same fixed pipeline:

```text
1. validateInput(raw)             — typed input or throw
2. resolve deps                   — resolve ApiRefs declared on the action
3. normalize(input, ctx)          — project the target bag
4. resolve acting principal       — identity + persona
5. evaluate policy(target, principal)
       ├─ allow → continue
       └─ deny  → framework writes denial audit, throws
6. handler(input, ctx)            — the actual work
7. (optional) success audit       — emitted by handler where applicable
```

The pipeline is the same for every action regardless of which plugin
owns it.

## Open posture

An action declares `{ kind: "open", reason: "..." }` when access
control is intentionally not applicable — for example, a public
"list current persona" call that returns the same data to any
authenticated caller.

The reason is required and is part of the action's audit signature.
"Open by accident" is not a valid posture.

## Client side

Clients invoke an action through `useServerAction(ref)`:

```tsx
"use client";
import { useServerAction } from "@plugin/ui";
import { sendMessageRef } from "@plugin/plugin-messages/apiRefs";

export function Composer(): ReactNode {
  const send = useServerAction(sendMessageRef);
  // …
  return <button onClick={() => send({ conversationId, body })}>Send</button>;
}
```

The client passes the typed input. The host runs the full pipeline
on the server.

## Next steps

- [Access control](./access-control.md) — policy expressions and
  vocabulary.
- [Audit](./audit.md) — denial rows, action audit emitters.
- [Testing](./testing.md) — driving actions from a test host.
