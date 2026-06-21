---
title: Frontend system
description: How plugin UI surfaces attach to the application.
sidebar_position: 1
sidebar_label: Overview
---

# Frontend system

The frontend system is the application composition layer. Plugins
contribute UI extensions — navigation items, pages, panels, cards,
widgets — and the host renders them at application-owned attachment
points. A single catch-all at `apps/host/app/[[...path]]/page.tsx`
dispatches every domain route.

## Pages and routes

Pages register through `PageBlueprint`. There are two shapes:

```tsx
// Trivial — no params, no host context
import { PageBlueprint } from "@plugin/ui";
import { GreetingPage } from "./components/GreetingPage.js";

export const greetingPageBlueprint = PageBlueprint.create({
  name: "greeting",
  path: "/greet",
  element: <GreetingPage />,
});
```

```tsx
// Context-aware — params + getApi
import { PageBlueprint, type PageRenderContext } from "@plugin/ui";
import { identityApiRef } from "@plugin/core";

export const dashboardBlueprint = PageBlueprint.create({
  name: "dashboard",
  path: "/dashboard/:teamId",
  render: async (ctx: PageRenderContext) => {
    const identity = await ctx.getApi(identityApiRef);
    const persona = await identity.getActivePersona();
    return <DashboardPage teamId={ctx.params.teamId} persona={persona} />;
  },
});
```

Both forms attach to the host's catch-all dispatcher. Include the
blueprint in the plugin's `contributes.extensions` array.

## Navigation

Navigation items register through `NavItemBlueprint`:

```tsx
import { NavItemBlueprint } from "@plugin/ui";

export const messagesNavItem = NavItemBlueprint.create({
  name: "messages-nav",
  to: "/messages",
  label: "Messages",
  icon: <MessagesIcon />,
});
```

The host collects nav items from every activated plugin and renders
them in a host-owned sidebar.

## Route refs

A plugin holds a typed `RouteRef<P>` for every URL it owns. Clients
turn a ref into a path through `useRouteRef`:

```tsx
"use client";
import { useRouteRef } from "@plugin/ui";
import { conversationRoute } from "@plugin/plugin-messages/apiRefs";

export function ConversationLink({ id }: { id: string }): ReactNode {
  const to = useRouteRef(conversationRoute)({ conversationId: id });
  return <a href={to}>Open</a>;
}
```

No plugin code hardcodes a URL string. The host owns the URL space
through the `bindRoutes({...})` call on the host setup.

External route refs name routes a plugin **links to** without
knowing which plugin owns them; the host binds external refs to
internal refs at boot.

## ApiRefs from client components

A client component reaches an API through the `useApi` hook:

```tsx
"use client";
import { useApi } from "@plugin/ui";
import { messagesApiRef } from "../apiRefs.js";

export function InboxBadge(): ReactNode {
  const messages = useApi(messagesApiRef);
  // …
}
```

`"use client"` is required at the top of any file that uses a hook or
attaches an event handler at the outer JSX level. Barrel-re-exported
components must be marked or the server-component compiler refuses
imports from the barrel in server contexts.

## Calling server actions from the client

```tsx
"use client";
import { useServerAction } from "@plugin/ui";
import { sendMessageRef } from "@plugin/plugin-messages/apiRefs";

export function Composer({ conversationId }: Props): ReactNode {
  const send = useServerAction(sendMessageRef);
  return (
    <button onClick={() => send({ conversationId, body: "hi" })}>Send</button>
  );
}
```

The action runs through the full server-side pipeline — validation,
deps, normalize, policy, handler. The client never sees the policy
evaluation; it sees the typed output or a typed error.

## Color and styling rules

- Every color flows through a CSS custom property declared in
  `packages/ui/src/tokens.css`. Hex color literals in JSX are
  rejected by `framework/no-hex-in-jsx`.
- Every exported component in a `.tsx` file annotates its return
  type. Enforced by `framework/explicit-component-return`.
- The aesthetic family is **editorial minimalism**: Geist Sans + Geist
  Mono, Linear indigo `#5e6ad2` as the single accent, near-white
  canvas, hairline borders, subtle depth. The visual standard lives
  outside the docs site, in the parent repo.

## Anchor-vs-button primitives

`<ActLink>` is the anchor-native primitive for navigation.
`<ActButton>` is reserved for real button verbs (submit, archive,
delete). They are not interchangeable: `<ActButton asChild>` wrapping
a `<Link>` does not put `data-act` on the SSR `<a>` and breaks
harness drives that depend on the attribute.

## Next steps

- [Frontend extensions](./extensions.md) — the extension tree, data
  refs, and inputs.
- [Plugin model](../../architecture/plugin-model.md)
