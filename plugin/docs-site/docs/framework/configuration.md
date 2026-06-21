---
title: Configuration
description: Layered config, schema-owned sections, and the federal→deployment floor.
sidebar_position: 13
---

# Configuration

Configuration is **data**, not code. Plugins declare the **schema**
for their config sections; the host's layered config supplies the
**values**; the merger enforces a federal/state floor so deployments
cannot weaken a baseline.

## Schema-owned sections

A plugin owns the schema for its config sections via
`contributes.sections`:

```ts
import { c } from "@plugin/core";

const messagesSection = c.object({
  attachments: c.object({
    maxBytes: c.number().min(0),
    allowedMimeTypes: c.array(c.string()),
  }),
});

contributes: {
  sections: {
    messages: messagesSection,
  },
}
```

The plugin reaches the resolved value through its plugin-scoped
context:

```ts
activate(ctx) {
  const cfg = ctx.config.get("messages");
  // cfg is fully typed from the schema
}
```

## Layered merge

The host resolves config across layers, in order:

1. **Framework defaults** baked into the plugin's schema.
2. **Federal layer** — the legally inviolable floor.
3. **State layer** — additional regional constraints.
4. **District layer** — deployment-level overrides.
5. **School layer** — site-specific overrides.

Each layer can only **tighten** the layer above it where the schema
declares the field is `.floor()`-protected. A deployment-level layer
cannot weaken a federal-layer floor downstream; the merger rejects
the merge with a typed error.

## Why config-first

A new role, a tightened policy, or a deployment-specific predicate is
a config change, not a code change. The narrow set of access-control
concepts that **are** code — the gate function shape, the canonical
ApiRef, the `policy` seam on server actions, the UI primitives —
exist to make the config-first model executable, not to encode
policy in TypeScript.

If you find yourself reaching for an inline persona check, a
hand-rolled `if (persona.kind !== "admin")` allowlist, or a
string-keyed permission that does not appear in config — that is the
moment the framework's seam is missing or you are side-stepping it.
Both are escalations, not shortcuts.

## Next steps

- [Access control](./access-control.md)
- [Plugin model](../architecture/plugin-model.md)
