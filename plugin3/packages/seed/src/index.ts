/**
 * @keystone/seed — named seed SCENARIOS for development + testing.
 *
 *   DEV:  the backend's dev-seed hook calls `runScenario(deps, process.env.KS_SEED)`
 *         on startup (default "demo"). Idempotent — restarts self-heal.
 *   TEST: import a scenario and run it against bootTestBackend's services, e.g.
 *         `SCENARIOS.complex.seed({ matter, directory, workflows, documents, db })`.
 *
 * A scenario is a pure function over the domain services (no boot, no HTTP). Add a
 * new one by writing `seedX(deps)` and registering it in SCENARIOS below.
 */
import type { PersonaKind } from "@keystone/plugin-directory-common";
import type { SeedDeps } from "./helpers.js";
import { seedDemo } from "./demo.js";
import { seedComplex } from "./complex.js";
import { seedVeteran } from "./veteran.js";
import { lifecycleScenarios } from "./lifecycle.js";

export type { SeedDeps } from "./helpers.js";
export {
  seedMatter,
  seedEdge,
  seedWorkflow,
  setWorkflow,
  seedIep,
  seedDocument,
  seedVersion,
  seedComment,
  seedSignature,
} from "./helpers.js";
export { seedDemo } from "./demo.js";
export { seedComplex } from "./complex.js";
export { seedVeteran } from "./veteran.js";
export { IEP_LIFECYCLE, seedToStage, lifecycleScenarios, type LifecycleStep } from "./lifecycle.js";
export { renderManifest } from "./manifest.js";

export interface Scenario {
  readonly name: string;
  readonly description: string;
  /** Lifecycle point this fixture parks the student at (stage scenarios only). */
  readonly stage?: string;
  /** Whose action comes next here — log in as this persona to drive it (stage scenarios only). */
  readonly turn?: PersonaKind;
  /** The UI area this fixture is built to develop / test (stage scenarios only). */
  readonly surfaces?: string;
  readonly seed: (deps: SeedDeps) => void;
}

/**
 * Every named fixture. The three HOLISTIC scenarios populate a whole caseload;
 * the `stage:*` scenarios (from the IEP lifecycle spine) park ONE student at a
 * single workflow point — see MANIFEST.md (generated from this registry).
 */
export const SCENARIOS: Readonly<Record<string, Scenario>> = {
  demo: { name: "demo", description: "The dev caseload across personas (6 students, one IEP each).", seed: seedDemo },
  complex: { name: "complex", description: "Rich workflows to surface every render path (in-flight + off-path terminals).", seed: seedComplex },
  veteran: { name: "veteran", description: "A student ~3 years into special ed — initial eval, three annual ARDs, a triennial re-eval in flight.", seed: seedVeteran },
  ...lifecycleScenarios(),
};

export const DEFAULT_SCENARIO = "demo";

/** Run a named scenario (falls back to the default if the name is unknown). Returns the scenario run. */
export function runScenario(deps: SeedDeps, name: string | undefined): Scenario {
  const scenario = (name !== undefined ? SCENARIOS[name] : undefined) ?? SCENARIOS[DEFAULT_SCENARIO]!;
  scenario.seed(deps);
  return scenario;
}
