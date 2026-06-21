import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Database } from "@iep/data";
import type { Page } from "playwright";
import { DEBUG } from "./debug";
import { evaluateExpects } from "./expects";
import type { Fleet, PersonaPage } from "./fleet";
import {
  snapshotAll,
  updatePriorRefs,
  type PriorReference,
} from "./snapshotter";
import { newRunId, RunStore, type RunManifest } from "./store";
import type {
  ActStep,
  NavigateStep,
  Step,
  Workflow,
} from "./workflow-schema";

// Engine — interpret a workflow JSON and drive the fleet to execute it.
// Minimum harness: three step kinds (snapshot / navigate / act). The
// agreement assertion lives inside each persona snapshot's JSON sidecar;
// the engine just orchestrates capture cadence.
//
// Per step:
//   1. Run the step's side effect (navigate or click; snapshot has none).
//   2. Snapshot every persona — derive, render, agreement, JPG.
//   3. Write the persona sidecars to disk.
//
// No expectations evaluation, no choice resolution, no barrier, no wait,
// no assert-only. Add those back when a real workflow demands them.

export type EngineRunOptions = {
  workflow: Workflow;
  fleet: Fleet;
  db: Database; // post-fixture-restore
};

export type EngineRunResult = {
  runId: string;
};

export async function runWorkflow(
  opts: EngineRunOptions,
): Promise<EngineRunResult> {
  const runId = newRunId();
  const store = new RunStore(opts.workflow.id, runId);

  const manifest: RunManifest = {
    workflowId: opts.workflow.id,
    runId,
    fixture: opts.workflow.seed,
    cast: opts.workflow.cast,
    stepIds: opts.workflow.steps.map((s) => s.id),
    startedAt: new Date().toISOString(),
  };
  await store.writeManifest(manifest);

  // Per-persona prior reference (hash + step index of the most
  // recent "changed" snapshot). Read by snapshotPersona to decide
  // whether to skip render this step.
  const priorRefs = new Map<string, PriorReference>();

  for (let i = 0; i < opts.workflow.steps.length; i++) {
    const step = opts.workflow.steps[i];
    DEBUG("engine.step", "begin", () => ({
      stepIndex: i,
      stepId: step.id,
      kind: step.kind,
    }));

    switch (step.kind) {
      case "snapshot":
        break;
      case "navigate":
        await driveNavigate(step, opts.fleet);
        break;
      case "act":
        await driveAct(step, opts.fleet);
        break;
    }

    // Snapshot every persona after every step. snapshotPersona
    // hashes derived and only re-renders when it changed; otherwise
    // a no-change record points at the prior changed step.
    const snapshots = await snapshotAll({
      store,
      stepIndex: i,
      stepId: step.id,
      db: opts.db,
      personaPages: opts.fleet.pages,
      priorRefs,
    });
    updatePriorRefs(priorRefs, snapshots, i);

    // Evaluate per-step expects against the persona snapshots and write
    // expects.json to the step directory. Empty/missing expects yields an
    // empty array; downstream readers treat the file's absence as "no
    // expects authored." See expects.ts for the matching semantics.
    const expectResults = evaluateExpects(step.expect, snapshots);
    if (expectResults.length > 0) {
      const failed = expectResults.filter((r) => !r.passed).length;
      DEBUG("engine.expects", "evaluated", () => ({
        stepIndex: i,
        stepId: step.id,
        total: expectResults.length,
        failed,
      }));
      const dir = store.stepDir(i, step.id);
      await writeFile(
        resolve(dir, "expects.json"),
        JSON.stringify(expectResults, null, 2),
      );
    }
  }

  await store.writeManifest({
    ...manifest,
    completedAt: new Date().toISOString(),
  });

  DEBUG("engine", "run complete", () => ({
    runId,
    workflowId: opts.workflow.id,
    stepCount: opts.workflow.steps.length,
  }));

  return { runId };
}

async function driveNavigate(step: NavigateStep, fleet: Fleet): Promise<void> {
  const personaPage = findPersona(fleet, step.actor);
  const url = urlForWeb() + step.path;
  DEBUG("engine.navigate", "goto", () => ({ actor: step.actor, url }));
  // `load` instead of `networkidle`: Playwright explicitly discourages
  // networkidle because background fetches (HMR websocket, analytics)
  // defeat the "500ms quiet" heuristic. `load` fires on the
  // DOMContentLoaded + window.load pair — what we need before snapshotting.
  await personaPage.page.goto(url, { waitUntil: "load", timeout: 15_000 });
}

async function driveAct(step: ActStep, fleet: Fleet): Promise<void> {
  const personaPage = findPersona(fleet, step.actor);
  const subjectId = step.act.subject;
  const selector = actSelector({
    name: step.act.name,
    intent: step.act.intent,
    subjectId,
  });

  DEBUG("engine.act", "click", () => ({
    actor: step.actor,
    selector,
    values: step.values ? Object.keys(step.values) : undefined,
  }));

  if (step.values) {
    await fillFormValues(personaPage.page, step.values);
  }

  const locator = personaPage.page.locator(selector);
  try {
    await locator.first().waitFor({ state: "visible", timeout: 10_000 });
  } catch (err) {
    // The raw `locator.waitFor` error is "Timeout 10000ms exceeded" — it
    // doesn't help diagnose WHY the element is missing. Probe the page
    // for the three usual causes so the next agent gets a precise
    // signal instead of a generic timeout:
    //
    //  - No data-act attributes ANYWHERE on the page → the build is
    //    stripping them (apps next.config `reactRemoveProperties` running
    //    in dev is the canonical bug class).
    //  - Other data-act values present, just not ours → the workflow
    //    references a name not wired in the registry, OR the persona is
    //    on a page that doesn't surface this action (out-of-scope view).
    //  - Element present but not visible → hydration timing or display
    //    rule (rarer; the original timeout already covers it).
    const diag = await personaPage.page.evaluate(() => {
      const els = Array.from(document.querySelectorAll("[data-act]"));
      const acts = els.map((el) => ({
        act: el.getAttribute("data-act") ?? "",
        intent: el.getAttribute("data-intent"),
        subject: el.getAttribute("data-subject"),
      }));
      return { count: els.length, acts: acts.slice(0, 12) };
    });
    if (diag.count === 0) {
      throw new Error(
        `engine: ${selector} not visible after 10s — and no [data-act] attributes exist anywhere on ${personaPage.page.url()}. ` +
          `Likely cause: the apps' next.config.ts reactRemoveProperties plugin is stripping data-act in this environment. ` +
          `Production-only stripping must be gated on NODE_ENV === "production".`,
      );
    }
    throw new Error(
      `engine: ${selector} not visible after 10s on ${personaPage.page.url()}. ` +
        `Found ${diag.count} other [data-act] element(s): ${diag.acts.map((a) => `${a.act}${a.intent ? `/${a.intent}` : ""}`).join(", ")}. ` +
        `The act name/intent may be misnamed, the persona may be on a page that doesn't surface this action (out-of-scope view), or the previous step failed silently. ` +
        `Original error: ${(err as Error).message}`,
    );
  }

  // Multi-match guard: without a subject, a workflow that says
  // "click evaluation.transition / report_drafted" on a page rendering N
  // candidates clicks whichever happens to be first in DOM order. Force
  // the author to disambiguate.
  if (!subjectId) {
    const count = await locator.count();
    if (count > 1) {
      throw new Error(
        `engine: selector ${selector} matched ${count} elements. Add an explicit \`subject\` to the act ref to disambiguate.`,
      );
    }
  }

  // A server-action click in Next.js can resolve three ways:
  //   1. Hard navigation (form action submit) — full document load.
  //   2. router.push() — URL changes, no document load.
  //   3. revalidatePath() in place — same URL, RSC payload replaced.
  // Race: start a navigation watcher BEFORE the click (don't miss the
  // event), click, then wait for the first signal that the action
  // settled. Filter `framenavigated` to the main frame so sub-frame
  // navs (Next.js devtools iframe, HMR injections) don't trigger.
  const mainFrame = personaPage.page.mainFrame();
  const navigationStarted = personaPage.page
    .waitForEvent("framenavigated", {
      predicate: (frame) => frame === mainFrame,
      timeout: 5_000,
    })
    .catch(() => null);

  await locator.first().click();

  const navEvent = await navigationStarted;
  if (navEvent) {
    await personaPage.page.waitForLoadState("load", { timeout: 10_000 });
  } else {
    // In-place: URL didn't change but the server action may still be
    // updating the DOM. 250ms quiescence is enough for revalidatePath's
    // RSC payload to land.
    await personaPage.page.waitForTimeout(250);
  }
}

// Form-fill helper. Iterates the values map and picks the right
// Playwright primitive for each input by tag/type:
//   - select → selectOption(value) (use "label:" prefix to opt into by-label)
//   - textarea / input[text|date|email|number|password|tel|url] → fill(value)
//   - input[checkbox|radio] → setChecked
// Failure to find a named input throws — that's the lift signal.
export async function fillFormValues(
  page: Page,
  values: Record<string, string>,
): Promise<void> {
  for (const [name, value] of Object.entries(values)) {
    const escapedName = cssEscape(name);
    // Scope to form elements only — `[name="X"]` alone matches
    // `<meta name="description">` and similar head-level metadata
    // tags, which the harness can't fill and shouldn't try.
    const locator = page.locator(
      `input[name="${escapedName}"], textarea[name="${escapedName}"], select[name="${escapedName}"]`,
    );
    await locator.first().waitFor({ state: "attached", timeout: 5_000 });
    const tag = await locator.first().evaluate((el) => el.tagName.toLowerCase());
    if (tag === "select") {
      if (value.startsWith("label:")) {
        const target = value.slice("label:".length);
        // Try exact label match first (bounded to 2s — the option set
        // is rendered at page load, so longer waits just delay the
        // honest fallback). On miss, fall back to substring matching
        // by querying the rendered <option> elements directly —
        // workflows say "label:Ada Lovelace" but the form's option
        // text might be "Ada Lovelace · Grade 4". The fallback is
        // bounded by the option list, so a typo still fails fast
        // rather than picking the wrong row.
        const exactMatched = await locator
          .first()
          .selectOption({ label: target }, { timeout: 2_000 })
          .then(() => true)
          .catch(() => false);
        if (!exactMatched) {
          const matchValue = await locator.first().evaluate((el, t) => {
            const select = el as HTMLSelectElement;
            for (const o of Array.from(select.options)) {
              if (o.text.includes(t)) return o.value;
            }
            return null;
          }, target);
          if (!matchValue) {
            throw new Error(
              `engine.fillFormValues: <select name="${name}"> has no option matching label "${target}" (neither exact nor substring)`,
            );
          }
          await locator.first().selectOption(matchValue);
        }
      } else {
        await locator.first().selectOption(value);
      }
      continue;
    }
    if (tag === "textarea") {
      await locator.first().fill(value);
      continue;
    }
    if (tag === "input") {
      const type = await locator
        .first()
        .evaluate((el) => (el as HTMLInputElement).type);
      if (type === "checkbox" || type === "radio") {
        await locator.first().setChecked(value === "true" || value === "on");
        continue;
      }
      await locator.first().fill(value);
      continue;
    }
    throw new Error(
      `engine.fillFormValues: unsupported element <${tag}> for name="${name}"`,
    );
  }
}

// Build the attribute selector for an act. Exported so tests can pin the
// composition without spinning up a browser.
export function actSelector(opts: {
  name: string;
  intent?: string;
  subjectId?: string;
}): string {
  const parts = [`[data-act="${cssEscape(opts.name)}"]`];
  if (opts.intent) parts.push(`[data-intent="${cssEscape(opts.intent)}"]`);
  if (opts.subjectId) parts.push(`[data-subject="${cssEscape(opts.subjectId)}"]`);
  return parts.join("");
}

export function findPersona(fleet: Fleet, label: string): PersonaPage {
  const found = fleet.pages.find((p) => p.persona.label === label);
  if (!found) {
    throw new Error(
      `engine: actor "${label}" is not in the cast (loaded: ${fleet.pages.map((p) => p.persona.label).join(", ")})`,
    );
  }
  return found;
}

// Escape a value for a `[attr="value"]` selector. Conservative: refuse
// values that contain `"`, `\`, or `]`, all of which can either escape the
// attribute syntax or close the selector early.
export function cssEscape(value: string): string {
  if (/["\\\]]/.test(value)) {
    throw new Error(`Refusing to interpolate unsafe value into selector: ${value}`);
  }
  return value;
}

// apps/web base URL for the harness to navigate to. The env override
// lets a CI runner or alternate dev setup point the fleet at a
// non-default port without editing this file.
function urlForWeb(): string {
  return process.env.WEB_BASE_URL ?? "http://localhost:3003";
}

// Re-export commonly imported step kinds from workflow-schema for tests.
export type { Step };
