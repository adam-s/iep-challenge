# `hello` — the paradigm plugin

This is the reference every plugin copies. It is intentionally tiny and IEP-free, but it
exercises **every seam and convention** the framework offers. When you lift or write a plugin,
mirror this shape.

## The three packages (standard A1)

A plugin is three workspace packages, split by tier — never one package mixing them:

```text
plugins/
  hello-common/    @keystone/plugin-hello-common   role: common-library
    src/index.ts   the wire contract: Greeting DTO, route paths, HELLO_PLUGIN_ID.
                   Pure types/constants — no react, no hono. Both tiers import it.
  hello-backend/   @keystone/plugin-hello-backend   role: backend-plugin
    src/greetings.ts   an ExtensionPoint other modules contribute to.
    src/index.ts       createBackendPlugin: registerInit({ deps:{ http, database, logger } });
                       a Drizzle table + GET /greeting route; + a createBackendModule that
                       adds a greeting through the extension point (inits BEFORE the plugin).
  hello/           @keystone/plugin-hello           role: frontend-plugin
    src/api.ts            HelloApi + helloApiRef (Greeting comes from -common).
    src/HelloApiClient.ts fetch client; base path derived from -common (can't drift).
    src/HelloPage.tsx     the page component; renders contributed `cards`.
    src/index.tsx         createFrontendPlugin bundling: apiExtension + the page (which
                          DECLARES a `cards` input) + a nav item; EXPORTS HelloCardBlueprint.
```

## Conventions it demonstrates

- **Cross-tier coupling goes through `-common`** (A7) — the client and the route share one
  `Greeting` type and one route path; change it once.
- **Components are private; extensions are the only way out** (A2) — `HelloPage` is plain
  React; it reaches the app only via the `PageBlueprint` extension in `index.tsx`.
- **Owner declares a slot + exports a blueprint** (A3) — the page declares a `cards`
  `createExtensionInput`, and the plugin exports `HelloCardBlueprint`
  (`attachTo: page:hello/home → cards`). Other plugins drop cards via `.make()` without
  importing anything here.
- **`createFrontendModule`** can inject cards into `hello` from outside, without forking it.
- **ApiRef is the cross-plugin frontend coupling** (A7) — consumers `useApi(helloApiRef)`;
  the impl is swappable (see `renderInApp` in the tests).
- **Backend = service DI + HTTP route + extension point** (A4/A5-ready) — the route reads the
  Drizzle `database` service; the `greetings` extension point + its module prove modules init
  before the plugin.
- **Package roles** (A9) — each package declares `keystone.role`.

## Copying it for a new plugin

1. `cp -r` the three dirs to `plugins/<x>{,-backend,-common}`; rename packages + ids.
2. Put the wire contract in `-common`; the route + service wiring in `-backend`; the page,
   ApiRef client, and any contributable slots in the frontend package.
3. Register: `apps/backend/src/index.ts` adds the backend plugin (+ modules);
   `apps/app/src/main.tsx` adds the frontend plugin.
4. Tests: a component test via `renderInApp` (stub the ApiRef), a blueprint test asserting
   `attachTo`, and a backend test driving the route/extension point.

## Tests here

- `HelloPage.test.tsx` — the page rendered in isolation with a stubbed `HelloApi`.
- `HelloCardBlueprint.test.ts` — the exported blueprint targets the page's `cards` slot.
- Cross-plugin composition (a plugin AND a module filling a slot) is proven in
  `@keystone/frontend-app-api`'s `createApp.test.tsx`.
