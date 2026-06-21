# Contributing to `plugin/`

A short, opinionated guide for anyone adding code to this framework
or a plugin that runs on it. The longer rationale for every rule
lives in [`DECISIONS.md`](./DECISIONS.md); the deep API contract
lives in [`temp/plugin-api-contract.md`](../temp/plugin-api-contract.md).
This doc is the "what you need to know in 5 minutes" version.

## What this framework is

Plugin-first composition. The host (`apps/host/`) is a thin Next.js
shell that activates a set of plugins at boot. Each plugin is a
self-contained domain unit (tables, server actions, ApiRefs,
React components, pages). Plugins never import each other directly
— they communicate through typed refs the host binds at activation.

Inspired by [Backstage](https://backstage.io)'s plugin model, adapted
for a Next.js + SQLite stack.

```
plugin/
├── apps/host/              Next.js composition root
├── packages/               Framework + tooling only
│   ├── core/               @plugin/core — contracts (refs, schema, ops)
│   ├── runtime/            @plugin/runtime — registries, host services
│   ├── ui/                 @plugin/ui — primitives only (no domain UI)
│   ├── services/           Per-host services (auth, cache, scheduler, health)
│   └── domain/             Pure domain logic (expression eval, rights graph)
└── plugins/                Every domain plugin + module lives here
    ├── audiences/                          (@plugin/plugin-audiences)
    ├── audiences-module-rights-graph/      (@plugin/audiences-module-rights-graph)
    ├── meetings/                           (@plugin/plugin-meetings)
    ├── messages/                           (@plugin/plugin-messages)
    └── ...
```

## The five concepts

1. **Plugin** — a self-contained domain unit. `definePlugin({ ... })`.
   Owns tables, refs, actions, components, pages, state machines.
2. **Module** — extends a host plugin via an extension point.
   `defineModule({ id, extends, ... })`. Same shape as a plugin
   minus the "owns a domain" claim.
3. **Ref** — a typed token naming a thing. Plugin imports the *ref*
   from `@plugin/core` (canonical) or a sibling plugin's `apiRefs.ts`
   (the only legitimate cross-plugin seam). Host binds the impl.
4. **Extension** — a contribution to the host's extension tree.
   `PageBlueprint.create(...)` for pages, `NavItemBlueprint.create(...)`
   for sidebar items.
5. **Activate** — `activate(ctx)` is the only function on the plugin
   manifest that has side effects. It runs once per host boot, in
   topologically-sorted order, with a dependency-injected context.

## The four accessors (one ref, four execution contexts)

| Context | Accessor | Where |
|---|---|---|
| Server component (RSC) | `await getServerApi(ref)` | `@plugin/runtime` |
| Client component | `useApi(ref)` | `@plugin/ui` |
| Server action handler | `ctx.api.get(ref)` | `ServerActionContext.deps` |
| Tests / boot | `host.apiRegistry.get(ref)` | `@plugin/runtime` |

Plugin code never branches on context — the file's kind picks the
accessor. The ref itself is the same everywhere.

## Add a new plugin in 5 minutes

```bash
pnpm new-plugin foo
```

That creates `plugins/foo/` with the standard layout
(`src/index.ts`, `src/apiRefs.ts`, `src/pages.tsx`, `package.json`,
`tsconfig.json`). Then:

1. Add to `apps/host/src/plugins.ts`:

   ```ts
   import fooPlugin from "@plugin/plugin-foo";
   export const plugins = [..., fooPlugin];
   ```

2. Add to `apps/host/package.json` deps:

   ```json
   "@plugin/plugin-foo": "workspace:*"
   ```

3. Run `pnpm install`. The plugin activates at the next boot.

That's the entire onboarding flow. Zero changes to `apps/host/app/`,
zero changes to other plugins, zero changes to `@plugin/ui` or
`@plugin/core`.

## Add a new module in 5 minutes

```bash
pnpm new-module foo bar
```

Creates `plugins/foo-module-bar/`. Wire it the same way (add to
`plugins.ts` + `apps/host/package.json`). Modules extend a host
plugin's extension point — they don't own a domain. The
`<host>-module-<name>` naming groups modules with their host in
a sorted listing.

## Add a page (existing plugin)

Page registration is a `PageBlueprint` contribution. Two forms:

```tsx
// Trivial — no params, no host context
import { PageBlueprint } from "@plugin/ui";
import { GreetingPage } from "./components/GreetingPage.js";

export const greetingPageBlueprint = PageBlueprint.create({
  name: "greeting",
  path: "/greet",
  element: <GreetingPage />,
});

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

Both forms attach to the host's catch-all dispatcher at
`apps/host/app/[[...path]]/page.tsx`. Include the blueprint in the
plugin's `contributes.extensions` array.

## Add a database table

Plugin owns its tables. Add to `plugins/<name>/src/tables.ts`:

```ts
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const things = sqliteTable("foo_things", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  createdAt: text("created_at").notNull(),
});

export type Thing = typeof things.$inferSelect;
export type NewThing = typeof things.$inferInsert;
```

In the plugin's `activate(ctx)`, apply the schema:

```ts
import { applySqliteSchema } from "@plugin/runtime";

activate(ctx) {
  const db = ctx.db.client();
  applySqliteSchema(db, [things]);
  // ... wire your store
}
```

For production migrations, run `pnpm db:generate` to regenerate
`apps/host/drizzle/migrations/0000_init.sql`. Add a line to
`apps/host/drizzle/schema.ts` exporting the new table.

The default SQLite database is `apps/host/.data/plugin_host.sqlite`
(override via `DATABASE_URL`). One file, no docker, no port.

## The hard rules

### F.1 — no cross-plugin imports outside the typed seam

Inside `plugins/<X>/src/**`, a file imports another plugin's
package ONLY via `/apiRefs` or `/extensionPoints`:

```ts
// OK
import { messagesApiRef } from "@plugin/plugin-messages/apiRefs";
import { templateFormattersExtensionPoint }
  from "@plugin/plugin-templates/extensionPoints";

// ERROR — bare cross-plugin import
import { getMessagesStore } from "@plugin/plugin-messages";

// ERROR — non-seam subpath
import { Composer } from "@plugin/plugin-messages/components";
```

Enforced by `__tests__/boundary.test.ts` (workspace walk) AND
`framework/no-cross-plugin-imports` (ESLint, fast-fail at edit time).

### F.2 — no hex color literals in JSX

Every color flows through a CSS custom property declared in
`packages/ui/src/tokens.css`:

```tsx
// OK
<div style={{ color: "var(--ui-accent)" }} />

// ERROR
<div style={{ color: "#5e6ad2" }} />
```

Enforced by `framework/no-hex-in-jsx` (ESLint).

### F.3 — exported components annotate their return type

Every `export function ComponentName(...)` in a `.tsx` file must
declare a return type:

```tsx
// OK
export function MyComponent(props: Props): ReactNode { ... }

// ERROR — missing return type
export function MyComponent(props: Props) { ... }
```

Enforced by `framework/explicit-component-return` (ESLint).

### Plugin files don't import `next/*` or `@/boot`

Host context flows through canonical ApiRefs (`identityApiRef`,
`requestContextApiRef`, `loggerApiRef`). Plugin pages call
`ctx.getApi(...)` or `getServerApi(...)`; they don't import
`next/headers`, `next/navigation`, or `getHost`. The exception is
the host itself (`apps/host/src/`) — it's the composition root and
is allowed to know about Next.

### Conventions on factory naming

| Pattern | Use |
|---|---|
| `create*` | Returns a REF/REGISTRY/RUNTIME handle (`createApiRef`, `createExtension`) |
| `define*` | Returns a CONTRIBUTION payload (`definePlugin`, `defineModule`, `defineServerAction`) |
| `use*` | Client-only React hook (`useApi`, `useServerAction`, `useRouteRef`) |
| `getServer*` | Server-side accessor (`getServerApi`) |
| `*Ref<T>` | Generic-parameterized opaque typed key |

## Doing the per-iteration cycle

Every change ends with:

1. **Typecheck.** `pnpm typecheck` at workspace root.
2. **Test.** `pnpm test`. Target: 0 failures, no new skips.
3. **Lint.** `pnpm lint --max-warnings 0`.
4. **Smoke.** `pnpm --filter @plugin/host dev` boots; affected
   routes return 200; click through at least the happy path.
5. **Commit.** Include a `Verified:` block in the body listing the
   commands you ran. See `DECISIONS.md` for the rationale.

## Where things live

- **Architectural decisions** — [`DECISIONS.md`](./DECISIONS.md).
  Append-only. Numbered D-0001 through (current high water).
  Every judgment call has an entry.
- **API contract** —
  [`../temp/plugin-api-contract.md`](../temp/plugin-api-contract.md).
  The five concepts + four accessors + every canonical ApiRef.
- **Roadmap** — [`../temp/ROADMAP.md`](../temp/ROADMAP.md). Tranche
  status, decision points, what's pending.
- **Plan** — `~/.claude/plans/sharded-petting-cascade.md`. The
  iteration-level resume protocol for the agent.

## When something feels wrong

If a rule seems to be standing in the way of the right code, that's
a real signal. Open a DECISIONS entry, document the case, and either
the rule moves or the code does. Don't disable lint rules silently;
they exist for the same reason the boundary test exists — to keep
the architecture from drifting under load.
