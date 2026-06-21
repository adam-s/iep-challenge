---
title: The four accessors
description: One ref, four execution contexts.
sidebar_position: 3
---

# The four accessors

A ref is the same value everywhere. What changes is **how** you reach
the implementation. The file's execution context picks the accessor.

| Context | Accessor | Where from |
| --- | --- | --- |
| Server component (RSC) | `await getServerApi(ref)` | `@plugin/runtime` |
| Client component | `useApi(ref)` | `@plugin/ui` |
| Server action handler | `ctx.api.get(ref)` | `ServerActionContext.deps` |
| Tests / boot | `host.apiRegistry.get(ref)` | `@plugin/runtime` |

The ref import is the same in every case. The plugin author does not
branch on context — the file's kind picks the accessor.

## Server component (RSC)

```tsx
// plugins/messages/src/components/Inbox.tsx
import { getServerApi } from "@plugin/runtime";
import { messagesApiRef } from "../apiRefs.js";

export default async function Inbox(): Promise<ReactNode> {
  const messages = await getServerApi(messagesApiRef);
  const items = await messages.listForCurrentPersona();
  return <InboxList items={items} />;
}
```

`getServerApi` resolves the host on the server side. No client bundle
includes it.

## Client component

```tsx
"use client";
import { useApi } from "@plugin/ui";
import { messagesApiRef } from "../apiRefs.js";

export function MessageBadge(): ReactNode {
  const messages = useApi(messagesApiRef);
  // …
}
```

`useApi` is a React hook. Client components that use it (or any other
hook, or any event handler at the outer JSX level) must open with
`"use client"`.

## Server action handler

```ts
defineServerAction({
  name: "messages.send",
  deps: { messages: messagesApiRef },
  policy: "messages.canSend",
  targetShape: { conversationId: c.string() },
  validateInput: input => /* … */,
  async handler(input, ctx) {
    const messages = ctx.deps.messages;
    return await messages.send(input);
  },
});
```

Inside a server action, the host resolves declared `deps` before
`handler` runs. `ctx.deps.<key>` is fully typed.

## Tests and boot

```ts
import { createTestHost } from "@plugin/runtime";
import { messagesApiRef } from "@plugin/plugin-messages/apiRefs";

const host = createTestHost({ plugins: [messagesPlugin] });
const messages = host.apiRegistry.get(messagesApiRef);
```

The test host exposes the same registries the runtime uses. The boot
script in `apps/host/src/` reaches the same surface through the real
`createHost` return value.

## Why this matters

The accessor surface is small on purpose. Plugin authors never
construct or pass a `Host` object; they don't carry a `getApi` callback
through the component tree; they don't branch on
`typeof window === "undefined"`. The ref is the API.
