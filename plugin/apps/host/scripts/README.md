# `apps/host/scripts/` — operational tooling

Scripts are organized by intent. **Don't add a new top-level file** —
put it in the subdirectory that matches what it does. If none fits,
that's the signal to introduce a new subdir, not a flat dumping
ground.

## Layout

```
scripts/
├── README.md                      ← you are here
├── snapshot.mjs                   ← canonical snapshot tool (pnpm snapshot)
├── audits/                        ← recurring, read-only quality checks
│   └── inline-style-audit.mjs     ←   pattern-mines style={{}} blocks
├── db/                            ← database tooling (SQLite + Drizzle)
│   ├── generate-sql.mts           ←   regenerate drizzle/migrations/0000_init.sql
│   ├── introspect.mts             ←   dump the union schema
│   ├── migrate.mts                ←   pnpm db:migrate  (idempotent)
│   └── smoke.mts                  ←   end-to-end SQLite verification
└── journeys/                      ← role-based Playwright walkthroughs
    ├── add-student.mjs            ←   Journey 1: admin adds Sasha + Avery + CM
    ├── broadcast.mjs              ←   admin sends a district broadcast
    ├── pwn.mjs                    ←   admin sends a Prior Written Notice
    └── reply.mjs                  ←   teacher replies to a message thread
```

## What lives where

- **`snapshot.mjs`** is the canonical multi-route snapshotter wired
  into `pnpm --filter @plugin/host snapshot`. Per
  [plugin/CLAUDE.md](../../../CLAUDE.md), every UI iteration ends
  with a snapshot run; this is the tool.

- **`audits/`** is for recurring read-only quality checks. Audits
  exit 0 (informational); enforcement belongs in tests. Add a new
  audit here only if it's something we'll run repeatedly — one-shot
  investigations don't get a permanent home.

- **`db/`** is for SQLite + Drizzle tooling. Migration generation,
  introspection, smoke. The host's `package.json` aliases
  `pnpm db:migrate` to `db/migrate.mts`.

- **`journeys/`** is for role-based Playwright walkthroughs. One
  file per journey. Each journey:
  1. Sets a `viewerId` cookie for a persona.
  2. Drives Playwright through a real workflow.
  3. Snapshots each step into `plugin/snapshots/<journey-name>/`.
  4. Reports frictions to stdout.

  See [plugin/temp/journey-iteration.md](../../../temp/journey-iteration.md)
  for the methodology. Re-run the same script as the "warm walk"
  after fixes land — pass `MODE=warm` so snapshots go to a parallel
  directory and a side-by-side diff is possible.

## What does NOT live here

- One-shot investigation scripts. If you write a script to debug a
  specific bug, run it, save its output as a snapshot or a friction
  note, then delete the script. Git history is its memory.
- Codemods. Same rationale — apply, commit, delete. The commit is
  the receipt; the script doesn't need to ship.
- Anything outside `apps/host/`. Workspace-wide tooling lives at
  the workspace root.

## When to delete vs reorganize

If you find yourself reaching for `mkdir scripts/things-i-wrote-once/`,
stop — that's a sign the script should be deleted instead. The four
subdirs above are durable categories. New subdirs must clear the
same bar: *we'll be writing more of these.*
