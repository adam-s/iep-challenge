# Screenshot iteration loop

A prompt for driving visual / interaction improvements to `iep-capture-mobile`
the same way [snapshot-capture.mjs](../../iep-assessment/scripts/snapshot-capture.mjs)
and [click-trace.mjs](../../iep-assessment/scripts/click-trace.mjs) drive
`iep-assessment`: run a deterministic walk through the surface, harvest
artifacts, look at them, change one thing, re-run.

The mobile equivalent of those scripts is the existing Detox smoke suite
([e2e/smoke.test.js](../e2e/smoke.test.js)) plus the artifacts Detox writes
under `.artifacts/<run>/`. We don't need a separate tool — the suite *is* the
walk, and Detox already saves the PNGs, video, UI hierarchy, sync log, and
device log every run.

## Use this when

- You're polishing a screen and want a tight see → change → re-see loop.
- A regression slipped in visually but tests still pass.
- You're adding a new screen and want to lock its appearance into the suite.

Not for: bug-fixing logic that has no visual signal (write a unit test
instead), or anything requiring real backend state changes.

## Preconditions (check before starting)

1. Debug build present at
   `ios/build/Build/Products/Debug-iphonesimulator/iepcapturemobile.app`.
   Otherwise: `npm run e2e:build` (multi-minute compile — only first run).
2. The iep-assessment dev API server running at `http://localhost:3002`.
   Otherwise the students list never resolves and `waitFor` times out.
3. iPhone 17 simulator available (`xcrun simctl list devices`).

If any precondition is missing, fix it first — do not weaken the test to
work around it.

## The loop

### 1. Capture

```sh
cd prototypes/iep-capture-mobile
npm run e2e:test          # = detox test -c ios.sim.debug
```

Each spec relaunches the app via `E2E.launchAppForTest()` (see
[e2e/setup.js](../e2e/setup.js)) and lands on a known screen. Detox auto-
captures on `testDone`/`testFailure`; the explicit
`element(...).takeScreenshot('NN-name')` calls add the labeled stills.

### 2. Review

Artifacts land at:

```
.artifacts/ios.sim.debug.<timestamp>/
  detox.log                 # human-readable; sync stalls show up here
  detox.trace.json          # chrome://tracing format
  <test name>/
    01-students-list.png    # labeled screenshot
    02-student-detail.png
    03-capture-screen.png
    test.mp4                # full video of that test
    *.viewhierarchy         # UI tree at testDone
    *.png                   # auto-snapshots (testDone, testFailure)
```

Open the PNGs. For each one ask:

- **Layout**: anything clipped, off-grid, or wrapping ugly?
- **Hierarchy**: does the eye go to what matters (student name, current goal)?
- **State**: do empty / loading / error states render, or did we only
  screenshot the happy path?
- **Accessibility**: tap targets ≥ 44pt? Contrast OK on text + chips? Are
  the testIDs used by the spec actually on the right elements (cross-check
  against the `.viewhierarchy` file)?
- **Drift**: diff against the previous run's PNG (Finder Quick Look side-by-
  side, or `git diff --no-index a.png b.png` for a yes/no).

For sync stalls or a `waitFor` timeout, open `detox.log` and search for
`SYNC` — with `session.debugSynchronization: 30_000` set in
[.detoxrc.js](../.detoxrc.js), Detox prints which resource (timer,
animation, network, JS queue) is busy. That tells you whether to add a host
to the URL blacklist in `e2e/setup.js`, wrap a splash in
`disableSynchronization()`, or fix a runaway timer in app code.

### 3. Improve

One change per iteration. Edit the screen, the design token, the testID, or
whichever single thing the artifact pointed at. Resist the urge to bundle.

If the change touches anything Detox runs against (testIDs, navigation
linking, app entry), rebuild before re-running:

```sh
npm run e2e:build
```

Otherwise (component internals only) the existing `.app` is fine.

### 4. Recapture

`npm run e2e:test` again. Compare the new `.artifacts/<new-timestamp>/`
against the previous one. If the screenshot you were targeting now looks
right *and* nothing else regressed, commit. If something else moved, decide
whether the regression is worse than the fix and iterate.

## Adding a new labeled state

The smoke spec's three `it()` blocks correspond directly to the named
`STATES` in `snapshot-capture.mjs` — each one drives the app to a known
state and captures a labeled PNG. To add coverage:

1. Add an `it(\"NN — short description\", async () => { ... })` to
   [e2e/smoke.test.js](../e2e/smoke.test.js).
2. Drive to the state with `tap()` / `typeText()`.
3. End with `await element(by.id('<screen-id>')).takeScreenshot('NN-name')`.
4. Run the loop above.

Use stable, data-derived testIDs (`students.row.{studentId}`, not
`students.row.0`) so a reordering doesn't silently pass.

## Stop conditions

Stop iterating when:

- Every labeled screenshot looks intentional and matches the design intent.
- `detox.log` has no `SYNC` warnings under `debugSynchronization`.
- The diff against the previous run is bounded (only the screens you
  intended to change moved).
- No new `console.error` lines appear in the log.

Do NOT stop because the suite is green — green + ugly is the failure mode
this loop exists to catch.

## What this loop is not

- **Not a test-authoring guide.** New behavior gets a new spec; this doc is
  about the recapture cadence, not coverage strategy.
- **Not a perf tool.** For latency or memory work, enable
  `instruments: { enabled: true }` in `.detoxrc.js` and analyze the
  `.trace` file in Xcode Instruments instead.
- **Not a substitute for design review.** Use this to catch regressions
  and tighten polish; bring real design questions to a person.
