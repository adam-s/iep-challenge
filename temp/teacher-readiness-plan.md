# Teacher-Readiness Plan: relay correctness, PDF drift detection, assessment UX

Grounded in the 2026-06-10 review of apps/web, apps/desktop, apps/relay.
Each phase is independently shippable and verified by `pnpm -w typecheck` plus
the tests added in that phase.

> **STATUS (2026-06-10): all four phases implemented and green.**
> 22 new tests (relay 10, web 5, desktop 7), full workspace typecheck clean,
> `scripts/test-pair.ts` e2e round-trip passing. The sentinel harness was
> mutation-verified (dropping `goal.status` from the PDF cell fails the test
> by name). Scope added mid-flight: **multi-teacher relay guards** (1.5).

---

## Phase 1 — Relay correctness & lifecycle

The phone client has a real "keeps attaching" path; the protocol has a
duplicate-save risk; the relay has unbounded state and zombie sockets.

### 1.1 Phone client socket hygiene (`apps/web/src/relay.ts`)
- `openSession()` must close any still-open previous socket before creating a
  new one. Today, a post-handshake relay `error` frame sets status to `"error"`
  without closing the WS (`onMessage`, line ~240); a `visibilitychange`-driven
  `reconnect()` then opens a second live socket while the first keeps its
  `message` listener → duplicate processing, one more per cycle.
- All socket handlers (`open`, `message`, `close`, `onBound`) must no-op when
  their socket is no longer `this.ws` — today a stale socket's close handler
  flips a healthy session to `"error"` and schedules a spurious reconnect.
- The `openSession()` promise must settle when the socket closes before
  `pair-bound` — today `await connect()` can hang forever.

### 1.2 End-to-end idempotent result saves
- Add `resultId: string` to the `CreateResult` payload
  (`packages/protocol/src/messages.ts`).
- Phone `RunForm` (`apps/web/src/App.tsx`): mint one UUID per capture session,
  reuse it across retries of the same submit, remint after a successful save.
- Laptop (`apps/desktop/electron/relay-client.cjs`): forward `resultId` as `id`
  in the POST to `/api/internal/results`.
- API route + `createResult` (`apps/desktop/src/lib/db/queries.ts`): accept
  optional `id`; if a result with that id already exists, return it instead of
  inserting a duplicate. An 8s-timeout retry can no longer double-save.

### 1.3 Relay server hardening (`apps/relay/src/server.ts`)
- Refactor into an exported `createRelay(opts)` (entry point keeps the same
  CLI/env behavior) so it can be integration-tested.
- Evict never-joined pairs after a TTL (default 15 min) so a connected laptop
  generating QR codes doesn't grow `pairs` forever.
- When a phone joins a pair that already has a live phone socket, close the
  old socket first (visible disconnect instead of silent zombie).
- Track pongs; terminate sockets that miss two ping intervals (half-open TCP
  cleanup).

### 1.4 Laptop client pair eviction (`apps/desktop/electron/relay-client.cjs`)
- On `createPair`, drop prior *unbound* pairs (one pending QR at a time) so the
  in-memory `pairs` Map can't grow unboundedly across a long Electron session.

### 1.5 Multi-teacher relay guards (added mid-implementation)
The relay was already structurally multi-tenant (laptops keyed by deviceId,
pairs by random 36⁶ code) but two gaps could cross teacher boundaries:
- `create-pair` on a code owned by a DIFFERENT device is now rejected
  (`pair-code-taken`) instead of silently overwriting the other teacher's
  routing entry — covers both accidental birthday collisions (~2% at 10k live
  pairs) and deliberate squatting. Same-device re-creates (the laptop
  re-advertising unbound pairs after reconnect) still work.
- Per-device pair cap (default 16, `IEP_RELAY_MAX_PAIRS`) so one client can't
  grow the map without bound.
- Tests: 3-teacher routing isolation; orphaned pairs reattach only to the
  same deviceId, never another teacher's laptop; cross-device create-pair
  rejected; cap enforced.
Known remaining gap (deferred, documented below): deviceId registration is
unauthenticated — an attacker who *learns* a deviceId could blackhole that
laptop's pairs during a grace window (not read them; payloads stay E2E).

### Tests (new)
- `apps/relay`: vitest integration test against a real server on an ephemeral
  port — register/create/join/forward round-trip, grace-window reattach,
  unbound-pair TTL eviction, second-phone join closes the first.
- `apps/web`: vitest unit tests for `PhoneRelay` with a scripted fake
  WebSocket — stale close handler doesn't clobber a new session, relay-error +
  reconnect closes the old socket (no duplicate handlers), openSession settles
  on close.

---

## Phase 2 — PDF field-coverage harness (apps/desktop)

Make "added a field, forgot the PDF" a failure you can't miss.

### 2.1 Test infrastructure
- Add vitest to `apps/desktop` (`vitest.config.ts` with the `@/` alias,
  `"test": "vitest run"` script). React components render via
  `react-dom/server.renderToStaticMarkup` — no browser needed.

### 2.2 Sentinel coverage test for print cells
- Export the cell components from `apps/desktop/src/lib/reports/cells.tsx`.
- New test builds a `Goal`, `Student`, and captures rows where every field
  holds a unique sentinel, renders the cells, and asserts each sentinel appears
  in the HTML. An explicit `OMITTED` allowlist (ids, timestamps,
  `criterionConsecutive`, `student.notes`, …) is typed with
  `satisfies Record<keyof Goal | keyof Student, …>` exhaustiveness — adding a
  schema column fails typecheck until you either render the field or
  consciously allowlist it.

### 2.3 Widget-kind scoring coverage
- Restructure `scoreOne` in `apps/desktop/src/lib/score.ts` from a switch into
  an exported scorer map + exported `NON_SCORING_KINDS` set (behavior
  unchanged).
- New test asserts every kind in the widget registry `PALETTE` is either in
  the scorer map or explicitly non-scoring — a new widget kind fails the test
  until classified.

---

## Phase 3 — Assessment-creation UX (apps/desktop)

### 3.1 Goal form: inline validation + no more 500 pages
- Convert the new-goal form to a client component using `useActionState`.
- Server action returns `{ error }` instead of throwing for: bad criterion
  type, target out of range, end date ≤ start date, missing template.
- Contextual target input: percent goals accept "80" (normalized to 0.8, with
  validation), other types show unit hints. Submit button gets a pending state.

### 3.2 Builder autosave (`builder-client.tsx`)
- Debounced autosave (~1s after last change) with a status indicator
  (Saving… / Saved HH:MM / "Save failed — retry"), manual Save retained.
- `beforeunload` warning while dirty or save in flight.
- Save errors no longer swallowed.

### 3.3 Delete confirmations
- Reusable `ConfirmButton` (two-step inline confirm) applied to template
  delete, report-template delete, goal delete, and student delete.

### 3.4 Template preview in the goal form
- Selecting a template shows its widget list (labels, in order) under the
  dropdown so teachers see what they're binding before creating the goal.

---

## Phase 4 — Classroom resilience (small, high-leverage)

- Bump relay grace-window default 30s → 10 min (`IEP_RELAY_GRACE_MS` still
  overrides): a closed laptop lid no longer kills every pair in 30 seconds.
- Phone roster refresh: "Refresh" affordance on the pick-student screen that
  re-issues `init-request`, so students/goals added on the desktop after
  pairing show up without re-scanning the QR.
- Friendly phone error mapping: `unknown-pair` renders as "This session has
  expired — open Connect phone on the laptop and scan a new QR code" with the
  raw reason demoted to small print.

---

## Explicitly deferred (worth doing, not in this pass)
- Offline capture queue on the phone (queue + flush on reconnect).
- Persistent pairs (`pairs` table) surviving Electron/relay restarts.
- SQLite backup/export UX (settings page: reveal db path, one-click backup).
- Playwright visual snapshots of `/print/reports/*`.
- Template versioning (goals pin a template revision).
- Result editing/deletion UI.

## Verification per phase
1. `pnpm -w typecheck`
2. `pnpm --filter @iep/relay test` / `--filter @iep/web test` /
   `--filter @iep/desktop test` (suites added in phases 1–2)
3. Phase 1 also: `apps/relay/scripts/test-pair.ts` round-trip still passes.
