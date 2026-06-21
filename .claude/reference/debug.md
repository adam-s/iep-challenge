# Debug and logging

One module, one API, file-and-console output, no namespaces. Same shape as sibling projects (`intercept2`, `hnswered`, `job-hunter`).

**Module:** [prototypes/iep-resource-chat/src/lib/debug.ts](../../prototypes/iep-resource-chat/src/lib/debug.ts).

```ts
DEBUG('location', 'message', () => ({ data }))
```

Lazy data factory so off-mode is free. ISO timestamp first token of every line so workflow + agent + script logs can be `cat`'d together and sorted. Output goes to console (cyan in a TTY) and appends to `/tmp/iep-debug/debug-YYYY-MM-DD.log`. Tail-friendly: `tail -f /tmp/iep-debug/debug-*.log` during a run.

Toggle with `DEBUG_LOGGING=true|false`. Default on in dev, off in production and test. No build-time flip — one running process should be debuggable without recompile.

**When stuck:** hypothesize → add targeted `DEBUG('hot-spot', ...)` calls → reproduce → narrow the location label → fix → either remove the logs or downgrade them to permanent useful ones. Don't leave stale "I was debugging this" logs.

**Diagnostic scripts** go in `<prototype>/scripts/` as `.mjs` files. Each one takes an optional `--label`, writes structured JSON output under `.snapshots/<label>/`, and prints a one-line summary table to stdout.

**Canonical visual snapshot pattern:** [prototypes/iep-ard-lifecycle/scripts/snapshot.mjs](../../prototypes/iep-ard-lifecycle/scripts/snapshot.mjs) — slimmest, most refined version. Single-pass Playwright capture, JPEG output, DOM probes, per-route console-error capture, summary.json. Copy from this when adding a new snapshot script.

**Other diagnostic patterns:** [snapshot-differentiate.mjs](../../prototypes/iep-resource-chat/scripts/snapshot-differentiate.mjs) and [smoke-mcp-challenge.mjs](../../prototypes/iep-resource-chat/scripts/smoke-mcp-challenge.mjs) — for workflow regressions, agent latency drift, MCP framing breakage.
