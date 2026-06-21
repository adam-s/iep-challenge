---
title: Testing
description: createTestHost, the boundary tests, and the per-iteration verification cycle.
sidebar_position: 14
---

# Testing

The framework ships a test host that mirrors the production host's
surface. Tests compose plugins, hit the registries directly, and
walk the same activation phase the real host walks.

## `createTestHost(...)`

```ts
import { createTestHost } from "@plugin/runtime";
import messagesPlugin from "@plugin/plugin-messages";
import { messagesApiRef } from "@plugin/plugin-messages/apiRefs";

const host = createTestHost({ plugins: [messagesPlugin] });
const messages = host.apiRegistry.get(messagesApiRef);
```

The test host runs the same validation phase the production host
runs. A misconfigured manifest fails the test the same way it fails
the boot.

## Server-action tests

A server-action test walks the full pipeline — validation, deps
resolution, normalize, policy, handler — by calling `host.run(...)`:

```ts
const result = await host.run("messages.send", {
  conversationId: "c1",
  body: "hello",
});
expect(result.id).toBeDefined();
```

A denial surfaces as a typed error from `host.run`:

```ts
await expect(host.run("messages.send", input)).rejects.toThrow(/denied/);
```

The matching denial audit row is reachable through the test host's
audit reader.

## Boundary tests

Two workspace-level checks enforce the architecture in CI:

- **`__tests__/boundary.test.ts`** walks every plugin source tree
  and rejects any cross-plugin import that is not via
  `/apiRefs` or `/extensionPoints`.
- **`framework/no-cross-plugin-imports`** is the matching ESLint
  rule. It fails fast at edit time, before a commit lands.
- **`framework/no-hex-in-jsx`** rejects hex color literals in JSX
  so colors flow through `packages/ui/src/tokens.css`.
- **`framework/explicit-component-return`** requires exported `.tsx`
  components to annotate their return type.

## Per-iteration verification cycle

Per the project's verification rule (`plugin/CLAUDE.md`), an
iteration is not done until you have run the artifact in its actual
runtime, observed a measurable success criterion, AND captured a
snapshot.

The cycle in shell form:

```shell
# 1. typecheck
pnpm typecheck

# 2. test
pnpm test

# 3. lint
pnpm lint --max-warnings 0

# 4. smoke
pnpm --filter @plugin/host dev   # background; wait for "Ready"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/<route>

# 5. snapshot — the receipt
pnpm --filter @plugin/host snapshot
```

The commit body should include a `Verified:` block listing the
commands and the observed success criteria. Typecheck + tests are
**necessary, not sufficient**: HTTP 200 is necessary, the JPEG is
the receipt.

## Why mutation tests matter

Test code that passes against the current implementation but does
not fail against an intentional regression is **noise**. The repo
runs targeted mutation passes against invariant-bearing modules
(state-machine guards, rights derivation, Drizzle queries) and
records surviving mutations as gaps. A surviving mutation is direct
evidence the test surface does not enforce what it claims.

## Next steps

- [Server actions](./server-actions.md)
- [Access control](./access-control.md)
