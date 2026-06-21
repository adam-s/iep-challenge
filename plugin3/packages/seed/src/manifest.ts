/**
 * Render MANIFEST.md from the SCENARIOS registry — the single source of truth, so
 * the doc can never drift (a test asserts the checked-in file equals this output;
 * `pnpm --filter @keystone/seed manifest` regenerates it). Pure string → string.
 */
import type { PersonaKind } from "@keystone/plugin-directory-common";
import { SCENARIOS, type Scenario } from "./index.js";

// Humanize a persona kind for the table ("case_manager" → "Case manager").
const turn = (k: PersonaKind | undefined): string =>
  k !== undefined ? k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "—";

export function renderManifest(): string {
  const all = Object.values(SCENARIOS);
  const holistic = all.filter((s) => s.stage === undefined);
  const stages = all.filter((s) => s.stage !== undefined);

  const lines: string[] = [
    "# Seed manifest",
    "",
    "> GENERATED — do not edit by hand. Regenerate with `pnpm --filter @keystone/seed manifest`.",
    "> Source of truth: the `SCENARIOS` registry in [`src/index.ts`](src/index.ts).",
    "",
    "Each scenario is a known fixture you can boot into: `KS_SEED=<name> pnpm dev` (default",
    "`demo`), or import it in a test and run it against `bootTestBackend`'s services. **Holistic**",
    "scenarios populate a whole caseload; **stage** scenarios park ONE student (Quinn Rivera) at a",
    "single point in the IEP lifecycle — cumulative, so a stage includes every step before it — to",
    "develop or test that point as the role whose turn it is.",
    "",
    "## Holistic scenarios",
    "",
    "| `KS_SEED` | Description |",
    "| --- | --- |",
    ...holistic.map((s: Scenario) => `| \`${s.name}\` | ${s.description} |`),
    "",
    "## IEP lifecycle stages",
    "",
    "| `KS_SEED` | Stage | Whose turn | Surfaces |",
    "| --- | --- | --- | --- |",
    ...stages.map((s: Scenario) => `| \`${s.name}\` | ${s.stage ?? "—"} | ${turn(s.turn)} | ${s.surfaces ?? s.description} |`),
    "",
  ];
  return lines.join("\n");
}
