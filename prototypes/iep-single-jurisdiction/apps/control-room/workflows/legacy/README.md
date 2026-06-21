# Legacy workflows

Quarantined here on 2026-05-17 because their navigate paths reference
routes that existed in the old `apps/admin` + `apps/case` topology but
don't exist in `apps/web`. The journey loop's workflow-routes vitest
([../../../src/orchestrator/workflow-routes.test.ts](../../src/orchestrator/workflow-routes.test.ts))
walks only the top-level `workflows/*.json` so anything in this subdir
is skipped by both the schema check and the route check.

They stay checked in as a record of intent — when the corresponding
flows lift into `apps/web`, the workflow JSON can be moved back up and
its paths re-pointed.

## What each one needs to lift

- **`admin-assigns-case-manager.json`** — drives the role-assignment
  flow. `/roles` and `/roles/new` don't exist in apps/web yet (admin
  used to manage roles directly). Lift candidate: a `/admin/roles`
  surface that mirrors the legacy `apps/admin/src/app/roles` shape.

- **`cm-records-reed.json`** — drives the REED capture flow. The
  apps/web REED surface lives at `/specialist/evaluations/[id]/reed`,
  but this workflow expects an `/evaluations` index + a
  `/case-manager/evaluations/new` create page that don't exist.
  Lift candidate: a specialist index page at `/specialist/evaluations`
  plus a creation form at `/specialist/evaluations/new`.

- **`evaluation-pipeline.json`** — drives the full eval lifecycle.
  Same routes as `cm-records-reed.json`. Same lift candidates.

When re-promoting one of these:

1. Update each `navigate.path` to a real route under `apps/web`.
2. Confirm every `act.name` resolves to a `data-act` attribute on a
   real element on the page the previous step navigated to.
3. Move the file up to `workflows/`. The schema vitest will validate
   it; the route vitest will re-check every nav path.
