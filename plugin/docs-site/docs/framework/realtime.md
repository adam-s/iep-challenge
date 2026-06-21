---
title: Realtime
description: Typed fire-and-forget pub/sub topics.
sidebar_position: 10
---

# Realtime

Realtime topics let one plugin notify others — and connected clients
— of an event without waiting for a response. The contract is
deliberately narrow: every topic has one payload type; publishers do
not see who received the message; filtering happens in the
subscriber.

## Declare a topic

```ts
// plugins/messages/src/realtime.ts
import { createRealtimeTopic } from "@plugin/core";

export const messageReceived = createRealtimeTopic<{
  conversationId: string;
  messageId: string;
}>({
  name: "message-received",
});
```

Add it to the plugin manifest:

```ts
contributes: {
  realtime: [messageReceived],
}
```

The host qualifies the topic as `${pluginId}.${name}` —
`messages.message-received` in this example.

## Publish from a server action

```ts
async handler(input, ctx) {
  const id = await ctx.deps.messages.send(input);
  ctx.realtime.publish(messageReceived, {
    conversationId: input.conversationId,
    messageId: id,
  });
  return { id };
}
```

A plugin can publish only to topics it owns. The host enforces this
through the plugin-scoped context.

## Subscribe from a client

```tsx
"use client";
import { useRealtimeTopic } from "@plugin/ui";
import { messageReceived } from "@plugin/plugin-messages/apiRefs";

export function InboxBadge(): ReactNode {
  const [count, setCount] = useState(0);
  useRealtimeTopic(messageReceived, () => setCount((n) => n + 1));
  return <span>{count}</span>;
}
```

## Transport

The current transport is an in-process bus: sync subscribers, no
network. Subsequent work swaps in a real WebSocket server when the
host needs cross-tab broadcasts. The plugin author writes the same
code in either case — the contract is the topic, not the wire.

## Fire-and-forget

Topics are intentionally one-way. State changes that need
acknowledgement go through server actions, not topics. If a publisher
needs to know "did this land," it is the wrong shape.

## Next steps

- [Server actions](./server-actions.md)
- [Frontend system](./frontend-system/index.md)
