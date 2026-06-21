# Closing the prototype-to-monorepo gap

The monorepo in `apps/` is being built **from** the prototypes in `prototypes/`. Not from the schema, not from `paradigm.md`, not from first principles. Every iteration is a lift, not an invention.

## Default loop

1. **Close a gap.** Open the next prototype surface missing from `apps/`. Lift it — code, structure, behavior. Drop the per-prototype scaffolding (own `package.json`, Tailwind/shadcn vendoring, per-prototype `DEBUG` module) and reconnect to the shared packages (`@iep/ui`, `@iep/domain`, `@iep/data`).
2. **Run the red-team and design skills inline.** Fix every finding before the commit.
3. **Commit.** Go to 1.

When picking what to lift next: `find prototypes -name "page.tsx" -o -name "route.ts"` and diff against `apps/`. Pick a surface that already exists in a prototype. Do not design. Do not propose a new feature menu.

If a prototype surface uses a pattern that doesn't fit the monorepo (e.g. an API route handler where the monorepo would use a server action), translate the pattern but keep the behavior. The lift is the behavior; the wire format is local.

## Never re-derive from the schema what a prototype already shipped

The audit-log viewer, the parent shell, and the forensic-replay `/history` page were all built from scratch in this monorepo when a prototype route existed for each. Read the relevant prototype directory before writing a new page.

## Legal-leakage rewriting (mandatory on every lift)

Before lifting any prototype page, grep it for `§|OBL-|\bCFR\b|\bIDEA\b|\bPWN\b|\bARD\b|manifestation` and rewrite each user-facing hit per the three-tier taxonomy in [../skills/citation-audit/SKILL.md](../skills/citation-audit/SKILL.md): Tier 1 (verbatim regulation text) moves to `DisclosureCard.citation`, Tier 2 (legal jargon in chrome) gets plain-language rewrites, Tier 3 (raw acronyms on family surfaces) gets first-use expansions. The lift is the right moment to clean these, not "later."

## Third-call-site rule

When the same inline pattern (className combo, helper function, mini-component) appears in three places under `apps/`, the next iteration must promote it to `@iep/ui` or `packages/domain` before adding the fourth.
