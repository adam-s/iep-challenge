# Docs Site Handoff

## Status

The Docusaurus docs site is up and rendering as a Backstage-style
documentation portal — sidebar nav, generated-index card grids,
right-rail TOC, Mermaid diagrams, and a generated reference section
driven by walking the workspace source.

## What ships

### Top-level navigation

- **Overview** — `docs/intro.md`. Site root at `/`.
- **Getting started** — `/getting-started/generated-index`.
  - Installation, project layout, create a plugin, create a module,
    run the host.
- **Architecture** — `/architecture/generated-index`.
  - The five concepts, the four accessors, plugin model, module
    model, refs and registries, host runtime, naming conventions.
- **Framework** — `/framework/generated-index`.
  - Plugin system, module system, extension points, services, access
    control, backend system (overview / registries / lifecycle),
    frontend system (overview / extensions), server actions, state
    machines, realtime, tables and storage, audit, configuration,
    testing.
- **Plugins** — `/plugins/generated-index`.
  - One card per built-in plugin and module (example, consumer,
    audiences, directory, meetings, meetings-config, messages,
    personas, routing, templates, audiences-module-rights-graph,
    templates-module-markdown).
- **Reference** — `/reference/generated-index`.
  - Generated plugin inventory, reference graph (Mermaid +
    consumes / contributes-to tables), API and extension refs.

### Verification

```bash
cd plugin
pnpm install
pnpm docs:generate
pnpm docs:build
```

All three succeed. The build emits a static site under
`docs-site/build/` and `node scripts/snapshot-docs.mjs` captures
JPEGs of the key pages into `plugin/snapshots/docs-site/docs-site/`.

A recent snapshot batch is on disk; review the JPEGs to validate the
visual standard:

- `00-home.jpg` — landing page with ASCII shape diagram.
- `01-getting-started.jpg`, `02-architecture.jpg`,
  `04-framework.jpg`, `07-plugins.jpg`, `09-reference.jpg` — the five
  Backstage-style card-grid indexes.
- `03-architecture-concepts.jpg` — the "five concepts" page with
  code blocks and right-rail TOC.
- `05-framework-server-actions.jpg` — pipeline diagram + field
  reference.
- `10-reference-graph.jpg` — the Mermaid subgraph plus the
  consumes / contributes-to tables.

## How to extend

### Add a framework page

Drop a Markdown file under
`plugin/docs-site/docs/framework/<your-page>.md` with the standard
frontmatter:

```yaml
---
title: Your title
description: One-line summary for the generated-index card.
sidebar_position: <integer>
---
```

The page appears in the sidebar and on the Framework
`generated-index` card grid automatically.

### Add a plugin entry

Drop `plugin/docs-site/docs/plugins/<plugin-id>.md`. Follow the shape
of the existing `messages.md` or `audiences.md` entries:

- Package + Source path lines at the top.
- "Why it ships" paragraph.
- "Related" links to framework pages it exercises.

### Regenerate inventory

Run `pnpm docs:generate` after any plugin manifest change. The
generator (`scripts/generate-reference.mjs`) walks the workspace and
rewrites three files under `docs/reference/generated/`:

- `plugin-inventory.generated.md`
- `reference-graph.generated.md` (Mermaid + tables)
- `api-and-extension-refs.generated.md`

### Capture a snapshot

```bash
# Boot the docs serve in one terminal:
cd plugin/docs-site
pnpm exec docusaurus serve --host 127.0.0.1 --port 3210 --no-open --dir build

# Snapshot in another:
node scripts/snapshot-docs.mjs
```

Add routes to the `ROUTES` array in `scripts/snapshot-docs.mjs` when
adding new sections.

## Things to know

- `routeBasePath: '/'` is set, so docs live at the site root. The
  intro doc carries `slug: /` to satisfy navbar-title links.
- Mermaid is enabled via `@docusaurus/theme-mermaid`. The peer
  `@mermaid-js/layout-elk` is pinned to silence the client-bundle
  resolution warning.
- The reference graph is intentionally subgraph-grouped by kind;
  plugin-to-plugin `consumes` / `contributesTo` relationships live
  in tables on the same page (they hairball if drawn as edges).
- The aesthetic follows the parent repo's Editorial Minimalism
  standard: Inter / mono fallback, near-white canvas, hairline
  borders, Linear indigo `#5e6ad2` as the single accent.
- Generated docs are deterministic — the generator does not write
  timestamps. Do not check in `docs-site/build`,
  `docs-site/.docusaurus`, or any `node_modules` directory.
