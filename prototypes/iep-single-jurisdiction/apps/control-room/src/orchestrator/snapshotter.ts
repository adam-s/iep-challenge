import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Database } from "@iep/data";
import { DEBUG } from "./debug";
import { derive, type DerivedView } from "./derive";
import type { PersonaPage } from "./fleet";
import { render, type RenderedView } from "./render";
import { checkAgreement, type AgreementResult } from "./agreement";
import { hashDerived } from "./hash";
import type { RunStore } from "./store";

// Captures what's known about one persona at one step. Two shapes:
//
//   kind: "changed"   — derived hash differs from the prior step for
//                       this persona. Full capture: rendered view +
//                       agreement check + JPG written.
//   kind: "no-change" — derived hash matches the prior step. Render
//                       + JPG skipped (cheaper); the dashboard cell
//                       references the prior step's image for visual
//                       reference. Per-persona expects still run
//                       against this step's derived view.
//
// Output (same paths whether changed or no-change):
//   .snapshots/control-room/runs/{wf}/{run}/steps/NNNN-stepId/personas/{label}.json
//                                                                    /{label}.jpg  (changed only)

export type PersonaSnapshotChanged = {
  kind: "changed";
  label: string;
  personId: string;
  displayName: string;
  url: string;
  viewport: { w: number; h: number };
  derived: DerivedView;
  derivedHash: string;
  rendered: RenderedView;
  agreement: AgreementResult;
  navigatedTo: Array<{ url: string; timestamp: string }>;
};

export type PersonaSnapshotNoChange = {
  kind: "no-change";
  label: string;
  personId: string;
  displayName: string;
  derived: DerivedView;
  derivedHash: string;
  referencesStepIndex: number;
  navigatedTo: Array<{ url: string; timestamp: string }>;
};

export type PersonaSnapshot = PersonaSnapshotChanged | PersonaSnapshotNoChange;

// Tracks the most recent "changed" step per persona, so the next
// step's snapshotPersona call knows what hash to compare against
// and which step's JPG to point a no-change cell at.
export type PriorReference = {
  hash: string;
  stepIndex: number;
};

const VIEWPORT = { width: 1440, height: 900 } as const;

export async function snapshotPersona(opts: {
  store: RunStore;
  stepIndex: number;
  stepId: string;
  db: Database;
  personaPage: PersonaPage;
  // The most recent "changed" step's hash + index for this persona,
  // or undefined if this is the first step.
  prior: PriorReference | undefined;
}): Promise<PersonaSnapshot> {
  const { store, stepIndex, stepId, db, personaPage, prior } = opts;
  const { persona, page, consoleErrors, navigationLog } = personaPage;

  const personasDir = await store.ensurePersonasDir(stepIndex, stepId);
  const jsonPath = resolve(personasDir, `${persona.label}.json`);
  const jpgPath = resolve(personasDir, `${persona.label}.jpg`);

  // Phase 1B: compute derived first (cheap — DB query + rights
  // filter). Hash it. If it matches the prior step, skip the heavy
  // render + JPG write and emit a no-change snapshot pointing at the
  // prior changed step for visual reference.
  const derived = await derive(db, persona);
  const derivedHash = hashDerived(derived);

  // Capture nav log + console errors regardless. Even on a no-change
  // step, a redirect or a console error is signal.
  const navigatedTo = [...navigationLog];
  navigationLog.length = 0;

  if (prior && prior.hash === derivedHash) {
    // Rotate the consoleErrors buffer too — we're emitting no-change,
    // but the next step's snapshot should only see its own errors.
    const consoleErrorsThisStep = [...consoleErrors];
    consoleErrors.length = 0;

    const snapshot: PersonaSnapshotNoChange = {
      kind: "no-change",
      label: persona.label,
      personId: persona.personId,
      displayName: persona.displayName,
      derived,
      derivedHash,
      referencesStepIndex: prior.stepIndex,
      navigatedTo,
    };
    await writeFile(jsonPath, JSON.stringify(snapshot, null, 2));

    DEBUG("snapshotter", "no-change", () => ({
      label: persona.label,
      stepIndex,
      stepId,
      derivedHash,
      referencesStepIndex: prior.stepIndex,
      navigatedTo: navigatedTo.length,
      consoleErrors: consoleErrorsThisStep.length,
    }));
    return snapshot;
  }

  // Reload before reading the DOM so observers' views reflect
  // DB-at-snapshot, not DB-at-their-last-navigation. Without this,
  // an observer who navigated at step 1 sees a snapshot from step 1
  // forever, even after the DB has moved through steps 2..N.
  // Reload only on the changed path — when we're about to render, we
  // need fresh DOM.
  const currentUrl = page.url();
  if (currentUrl && currentUrl !== "about:blank") {
    try {
      await page.reload({ waitUntil: "load", timeout: 10_000 });
    } catch (err) {
      DEBUG("snapshotter", "reload failed — using stale DOM", () => ({
        label: persona.label,
        url: currentUrl,
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  }

  const rendered = await render(page, consoleErrors);

  // Rotate the consoleErrors buffer so the next step's snapshot
  // reports only errors emitted in that step. Mutating in place
  // keeps the fleet's reference live.
  consoleErrors.length = 0;

  const agreement = checkAgreement(derived, rendered);

  const snapshot: PersonaSnapshotChanged = {
    kind: "changed",
    label: persona.label,
    personId: persona.personId,
    displayName: persona.displayName,
    url: rendered.url,
    viewport: { w: VIEWPORT.width, h: VIEWPORT.height },
    derived,
    derivedHash,
    rendered,
    agreement,
    navigatedTo,
  };

  // JPEG q80 to match snapshot.mjs precedent across the prototypes.
  // fullPage:true so the PersonaCard can render the whole persona
  // experience inside a viewport-aspect-ratio frame.
  const buf = await page.screenshot({
    type: "jpeg",
    quality: 80,
    fullPage: true,
  });
  await writeFile(jpgPath, buf);
  await writeFile(jsonPath, JSON.stringify(snapshot, null, 2));

  DEBUG("snapshotter", "wrote persona", () => ({
    label: persona.label,
    stepIndex,
    stepId,
    derivedHash,
    agreementOk: agreement.ok,
    mismatches: agreement.mismatches.length,
  }));

  return snapshot;
}

// Convenience: snapshot every persona on the cast, returning the array
// in cast order (mirrors fleet.pages). The caller (engine.runWorkflow)
// owns the per-persona PriorReference map so it can be updated between
// steps.
export async function snapshotAll(opts: {
  store: RunStore;
  stepIndex: number;
  stepId: string;
  db: Database;
  personaPages: readonly PersonaPage[];
  // Read by snapshotPersona to decide whether to skip render. The
  // caller mutates this map after each step using `updatePriorRefs`.
  priorRefs: Map<string, PriorReference>;
}): Promise<PersonaSnapshot[]> {
  // Sequential rather than parallel — Playwright's `page.screenshot()`
  // contention across N contexts in the same browser causes intermittent
  // timeouts. Sequential keeps each capture clean; total time is
  // ~N × 200ms which is fine. For no-change personas this drops to
  // single-digit ms each.
  const out: PersonaSnapshot[] = [];
  for (const personaPage of opts.personaPages) {
    out.push(
      await snapshotPersona({
        store: opts.store,
        stepIndex: opts.stepIndex,
        stepId: opts.stepId,
        db: opts.db,
        personaPage,
        prior: opts.priorRefs.get(personaPage.persona.label),
      }),
    );
  }
  return out;
}

// Update the per-persona prior-reference map after a step. For
// "changed" snapshots, record the new hash + step index. For
// "no-change" snapshots, the prior reference is preserved (so a long
// streak of no-change cells all point at the original changed step
// for their thumbnail).
export function updatePriorRefs(
  priorRefs: Map<string, PriorReference>,
  snapshots: readonly PersonaSnapshot[],
  stepIndex: number,
): void {
  for (const snap of snapshots) {
    if (snap.kind === "changed") {
      priorRefs.set(snap.label, {
        hash: snap.derivedHash,
        stepIndex,
      });
    }
    // no-change: existing entry already points at the right step.
  }
}
