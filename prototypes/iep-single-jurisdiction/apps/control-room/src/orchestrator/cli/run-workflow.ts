import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createPostgresClient } from "@iep/data";
import { DEBUG } from "../debug";
import { assertSafeTargetDb, dropAndCreateFromTemplate } from "../db";
import { runWorkflow } from "../engine";
import { FIXTURES } from "../fixtures";
import { startFleet } from "../fleet";
import { workspaceRoot } from "../paths";
import { resolvePersonas, type PersonaLabel } from "../personas";
import { startChildren, stopAll } from "../process-manager";
import { parseWorkflow, type Workflow } from "../workflow-schema";

// CLI: `pnpm --filter control-room run-workflow <workflow-name>`
//
// End-to-end: restore the fixture DB → start apps/web → authenticate the
// fleet → run the workflow → tear down. Prints the dashboard URL for
// the produced run on completion.

const DASHBOARD_URL =
  process.env.CONTROL_ROOM_DASHBOARD_URL ?? "http://localhost:4444";

async function main(): Promise<void> {
  const [workflowName] = process.argv.slice(2);
  if (!workflowName) {
    throw new Error(
      "Usage: pnpm run-workflow <workflow-name>\n" +
        "  e.g. pnpm run-workflow evaluation-pipeline",
    );
  }

  const dbUrl =
    process.env.IEP_CONTROL_ROOM_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error(
      "run-workflow needs IEP_CONTROL_ROOM_DATABASE_URL (or DATABASE_URL) set. Example: postgres://localhost:5432/iep_control_room",
    );
  }
  // Run drops + recreates the target DB. Refuse to do that to the dev
  // DB (iep_app) or any other non-control-room database — the DATABASE_URL
  // fallback above is convenient but lethal if it points at iep_app.
  assertSafeTargetDb(dbUrl);
  const personaSecret = process.env.IEP_PERSONA_SECRET;
  if (!personaSecret || personaSecret.length < 32) {
    throw new Error(
      "IEP_PERSONA_SECRET must be set and >=32 chars. `openssl rand -hex 32`",
    );
  }

  const root = workspaceRoot();
  const workflow = await loadWorkflow(root, workflowName);
  DEBUG("run-workflow", "loaded", () => ({
    id: workflow.id,
    cast: workflow.cast,
    seed: workflow.seed,
    steps: workflow.steps.length,
  }));

  // 1) Restore fixture into the control-room DB.
  const fixture = FIXTURES.find((f) => f.name === workflow.seed);
  if (!fixture) {
    throw new Error(
      `Workflow "${workflow.id}" references fixture "${workflow.seed}" which is not in the catalog. Run \`pnpm fixtures:build\` first, and add the fixture to src/orchestrator/fixtures.ts.`,
    );
  }
  // eslint-disable-next-line no-console
  console.log(`[run-workflow] restoring ${fixture.templateName} -> control-room DB`);
  await dropAndCreateFromTemplate(dbUrl, fixture.templateName);

  // 2) Start apps/web as a managed child pointed at the freshly
  //    restored control-room DB — unless IEP_WEB_SKIP_SPAWN is set,
  //    in which case the harness reuses whatever's already on the
  //    port. Operator owns the DB-URL in shared mode.
  const skipSpawn =
    process.env.IEP_WEB_SKIP_SPAWN === "true" ||
    process.env.IEP_WEB_SKIP_SPAWN === "1";
  // eslint-disable-next-line no-console
  console.log(
    `[run-workflow] ${skipSpawn ? "using already-running apps/web (IEP_WEB_SKIP_SPAWN)" : "starting apps/web"}`,
  );
  if (skipSpawn) {
    // eslint-disable-next-line no-console
    console.warn(
      `[run-workflow] WARNING: shared-process mode trusts the operator to have apps/web pointed at the control-room DB. ` +
        `Mismatched DBs will produce derived↔rendered disagreements that look like real bugs.`,
    );
  }
  const [webHandle] = await startChildren({
    databaseUrl: dbUrl,
    personaSecret,
    cwd: root,
  });

  // 3) Resolve personas and start the fleet.
  // eslint-disable-next-line no-console
  console.log(`[run-workflow] resolving personas + starting fleet`);
  const personas = await resolvePersonas(
    dbUrl,
    workflow.cast as PersonaLabel[],
  );
  // Fleet points at whichever apps/web the process-manager produced —
  // spawned harness child (default :3004) or the shared dev server
  // (:3003 when IEP_WEB_SKIP_SPAWN=true). WEB_BASE_URL can still
  // override for off-host setups.
  const webUrl = process.env.WEB_BASE_URL ?? webHandle.url;
  // The engine's driveNavigate reads urlForWeb() — which defaults to
  // :3003 — so we have to pin WEB_BASE_URL here too, not just hand it
  // to startFleet. Without this every workflow step navigates to the
  // wrong port after the auth handshake succeeded.
  process.env.WEB_BASE_URL = webUrl;
  // eslint-disable-next-line no-console
  console.log(`[run-workflow] fleet pointing at ${webUrl}`);
  const fleet = await startFleet({
    personas,
    personaSecret,
    webUrl,
  });

  // 4) Run the workflow.
  const { db, client } = createPostgresClient(dbUrl, { max: 2 });
  try {
    const result = await runWorkflow({ workflow, fleet, db });
    // eslint-disable-next-line no-console
    console.log(
      `\n[run-workflow] ${workflow.id} run ${result.runId} captured (${workflow.steps.length} steps × ${workflow.cast.length} personas)`,
    );
    // eslint-disable-next-line no-console
    console.log(
      `[run-workflow] open: ${DASHBOARD_URL}/runs/${result.runId}?wf=${encodeURIComponent(workflow.id)}\n`,
    );
  } finally {
    // Each teardown step is independent — a failure in one must not skip
    // the next, or the apps/web child process leaks (red-team #1).
    await safeAwait("db client", () => client.end({ timeout: 1 }));
    await safeAwait("playwright fleet", () => fleet.close());
    await safeAwait("apps/web child", () => stopAll());
  }
}

async function safeAwait(
  label: string,
  fn: () => Promise<unknown>,
): Promise<void> {
  try {
    await fn();
  } catch (err) {
    DEBUG("run-workflow.teardown", "ignored failure", () => ({
      label,
      message: (err as Error).message,
    }));
  }
}

async function loadWorkflow(
  workspaceRootPath: string,
  name: string,
): Promise<Workflow> {
  // Allow `name` or `name.json` and support workflow ids like "evaluation-pipeline-v1"
  // when the file is named "evaluation-pipeline.json".
  const candidates = [
    resolve(workspaceRootPath, "apps/control-room/workflows", `${name}.json`),
    resolve(workspaceRootPath, "apps/control-room/workflows", name),
  ];
  for (const p of candidates) {
    try {
      const raw = await readFile(p, "utf8");
      return parseWorkflow(JSON.parse(raw));
    } catch {
      // try next
    }
  }
  throw new Error(
    `Workflow "${name}" not found. Tried: ${candidates.join(", ")}`,
  );
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("run-workflow failed:", err);
  process.exit(1);
});
