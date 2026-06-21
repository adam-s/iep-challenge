import type { ExpectResult } from "./expects";
import {
  normalizePersonaSnapshot,
  type AgreementMismatch,
  type PersonaSnapshot,
} from "../lib/wire";

// Pure diff logic between two runs of the same workflow. Operates on
// already-loaded per-cell snapshots + per-step expects (the page does
// the disk reads, this module does the comparison) so the result is
// unit-testable without filesystem coupling.
//
// The unit of comparison is a (stepIndex, personaLabel) cell. Per cell
// we ask five questions:
//   1. Did derivedHash change? (almost-everything-else implies this)
//   2. Did the agreement result change? (ok flip, or mismatch set diff)
//   3. Did any per-actor expect flip pass↔fail?
//   4. Did console errors appear/disappear?
//   5. Did the cell's lifecycle kind flip (changed↔no-change↔empty)?
//
// `unchanged` means none of the five fired. The render layer can pick
// which reasons matter for highlighting; this module just reports them.

export type DiffReason =
  | "derived"
  | "agreement"
  | "expects"
  | "console"
  | "lifecycle";

export type CellDiff = {
  // True iff none of the five signals fired and the cell exists in
  // both runs. A cell missing from baseline is `same: false` with
  // reason "lifecycle" (its kind effectively went from "absent" to
  // whatever it is now).
  same: boolean;
  reasons: DiffReason[];
  // When the same cell exists in baseline, point at it so the drawer
  // can render baseline derived/expects side-by-side with current.
  baselineSnapshot?: PersonaSnapshot;
  baselineExpectsForActor?: ExpectResult[];
};

export type CellLookup = {
  // Keyed by `${stepIndex}:${personaLabel}`. Null = no file on disk
  // (legitimate "empty" cell in that run).
  snapshots: Map<string, PersonaSnapshot | null>;
  // Keyed by stepIndex.
  expectsByStep: Map<number, ExpectResult[]>;
};

// Diff a single cell. Returns the per-cell verdict. Both inputs are
// optional so the caller doesn't have to pre-check for absence.
export function diffCell({
  current,
  baseline,
  personaLabel,
}: {
  current: PersonaSnapshot | null | undefined;
  baseline: PersonaSnapshot | null | undefined;
  personaLabel: string;
  currentExpectsForActor?: ExpectResult[];
  baselineExpectsForActor?: ExpectResult[];
}): CellDiff;
export function diffCell(args: {
  current: PersonaSnapshot | null | undefined;
  baseline: PersonaSnapshot | null | undefined;
  personaLabel: string;
  currentExpectsForActor?: ExpectResult[];
  baselineExpectsForActor?: ExpectResult[];
}): CellDiff {
  const reasons: DiffReason[] = [];

  const cur = args.current ? normalizePersonaSnapshot(args.current) : null;
  const base = args.baseline ? normalizePersonaSnapshot(args.baseline) : null;

  // 5. Lifecycle: kind flip OR presence flip. Handle first because the
  // other signals only make sense when both cells are present.
  const curPresent = cur !== null;
  const basePresent = base !== null;
  if (curPresent !== basePresent) {
    reasons.push("lifecycle");
    return {
      same: false,
      reasons,
      baselineSnapshot: base ?? undefined,
      baselineExpectsForActor: args.baselineExpectsForActor,
    };
  }
  if (cur && base && cur.kind !== base.kind) {
    reasons.push("lifecycle");
  }

  if (cur && base) {
    // 1. Derived hash. Cheap, deterministic.
    if (cur.derivedHash !== base.derivedHash) {
      reasons.push("derived");
    }
    // 2. Agreement: only present on "changed" kind. If one side is
    // no-change and the other is changed, lifecycle already fired.
    if (cur.kind === "changed" && base.kind === "changed") {
      if (cur.agreement.ok !== base.agreement.ok) {
        reasons.push("agreement");
      } else if (
        !mismatchSetsEqual(cur.agreement.mismatches, base.agreement.mismatches)
      ) {
        reasons.push("agreement");
      }
      // 4. Console errors — included in mismatches as a "console-error"
      // kind, but worth its own signal because new errors are usually
      // the load-bearing regression.
      const curConsole = cur.agreement.mismatches.filter(
        (m) => m.kind === "console-error",
      ).length;
      const baseConsole = base.agreement.mismatches.filter(
        (m) => m.kind === "console-error",
      ).length;
      if (curConsole !== baseConsole && !reasons.includes("agreement")) {
        reasons.push("console");
      } else if (curConsole !== baseConsole) {
        reasons.push("console");
      }
    }
  }

  // 3. Expects: compare per-actor results. Pass→fail or fail→pass on
  // any marker flips this. New/removed marker entries also count.
  const curExpects = args.currentExpectsForActor ?? [];
  const baseExpects = args.baselineExpectsForActor ?? [];
  if (!expectsEqual(curExpects, baseExpects)) {
    reasons.push("expects");
  }

  return {
    same: reasons.length === 0,
    reasons,
    baselineSnapshot: base ?? undefined,
    baselineExpectsForActor: args.baselineExpectsForActor,
  };
}

function mismatchSetsEqual(
  a: readonly AgreementMismatch[],
  b: readonly AgreementMismatch[],
): boolean {
  if (a.length !== b.length) return false;
  const aKeys = a.map(mismatchKey).sort();
  const bKeys = b.map(mismatchKey).sort();
  for (let i = 0; i < aKeys.length; i++) {
    if (aKeys[i] !== bKeys[i]) return false;
  }
  return true;
}

// Exported because the harness-run skill's CLI (scripts/run-diff.ts)
// needs the same canonical-key serialization when computing the
// "+/− mismatch" facts it prints under each loud finding. Keeps the
// CLI from re-deriving the key shape and silently drifting from the
// in-tree diff comparison.
export function mismatchKey(m: AgreementMismatch): string {
  switch (m.kind) {
    case "queue-missing-in-rendered":
    case "queue-extra-in-rendered":
    case "focus-mode-absence":
      return `${m.kind}::${m.queueKind}::${m.subjectId}`;
    case "badge-missing-in-rendered":
    case "badge-extra-in-rendered":
      return `${m.kind}::${m.badgeKind}::${m.subjectId}`;
    case "console-error":
      return `${m.kind}::${m.message}`;
  }
}

function expectsEqual(
  a: readonly ExpectResult[],
  b: readonly ExpectResult[],
): boolean {
  if (a.length !== b.length) return false;
  const keyOf = (r: ExpectResult): string =>
    `${r.actor}::${r.kind}::${r.marker}::${r.passed ? "p" : "f"}::${[
      ...r.observedMarkers,
    ]
      .sort()
      .join(",")}`;
  const aKeys = a.map(keyOf).sort();
  const bKeys = b.map(keyOf).sort();
  for (let i = 0; i < aKeys.length; i++) {
    if (aKeys[i] !== bKeys[i]) return false;
  }
  return true;
}

// Roll-up summary for the page header: how many cells changed by
// reason, plus a global "any change anywhere".
export type DiffSummary = {
  totalCells: number;
  changedCells: number;
  byReason: Record<DiffReason, number>;
};

export function summarizeDiff(diffs: CellDiff[]): DiffSummary {
  const byReason: Record<DiffReason, number> = {
    derived: 0,
    agreement: 0,
    expects: 0,
    console: 0,
    lifecycle: 0,
  };
  let changed = 0;
  for (const d of diffs) {
    if (!d.same) changed++;
    for (const r of d.reasons) byReason[r]++;
  }
  return {
    totalCells: diffs.length,
    changedCells: changed,
    byReason,
  };
}
