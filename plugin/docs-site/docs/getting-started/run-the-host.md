---
title: Run the host
description: Boot the Next.js host, hit a route, capture a snapshot.
sidebar_position: 6
---

# Run the host

The host is `apps/host/`. It is a thin Next.js shell whose only job is
to construct the activation set, call `createHost({ plugins })`, and
render whichever extensions the plugins contribute. Every domain route
is handled by a single catch-all at `app/[[...path]]/page.tsx`.

## Boot the dev server

```shell
pnpm --filter @plugin/host dev
```

Wait until `Ready in <N>s` appears in the dev log. The default URL is
`http://localhost:3000/`.

## Verify a route

`curl` first; visit second. Verification is non-negotiable per the
project's verification rule (`plugin/CLAUDE.md`):

```shell
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/<your-route>
```

200 means the route resolved. 500 means the dev-server output names
the file and line — read it, fix it, retry. Do not commit through a
500.

## Snapshot

Per the parent CLAUDE.md, an iteration that ships UI ends with a
captured JPEG, not an HTTP code:

```shell
pnpm --filter @plugin/host snapshot
```

The snapshot script in the host writes to `plugin/snapshots/`. Look at
the JPEG before declaring the iteration complete. HTTP 200 is
necessary; the JPEG is the receipt.

## Database

The host writes to a single SQLite file at
`apps/host/.data/plugin_host.sqlite`. Override the path with
`DATABASE_URL`. There is no separate database server, no port, no
container.

To regenerate migrations after a schema change:

```shell
cd apps/host
pnpm db:generate
```

The generated SQL lands at `apps/host/drizzle/migrations/`.

## Common boot failures

| Symptom | Likely cause |
| --- | --- |
| `Cannot find module …@plugin/plugin-foo` | `apps/host/package.json` is missing the `workspace:*` dependency. Run `pnpm install`. |
| `Cannot resolve … .js` in a workspace package | `next.config.mjs` `extensionAlias` is misconfigured. The transpiled package imports `./file.js` but the file is `.ts` source. |
| `Manifest validation failed: …` | The plugin's `contributes` declares a surface the host can't bind. Read the validator error — it names the offending field. |
| `Too many clients already` during a long dev session | HMR is leaking a module-scope singleton. Pin the singleton on `globalThis.__yourKey` rather than `let singleton`. |

## Next steps

- [Architecture](../architecture/index.md) — what the host validates.
- [Framework](/framework/generated-index) — the contribution surfaces.
