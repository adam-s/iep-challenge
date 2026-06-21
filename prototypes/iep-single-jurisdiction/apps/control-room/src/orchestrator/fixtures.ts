import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { createEmpty, markAsTemplate, maintenanceUrl, parseDbUrl } from "./db";
import { DEBUG } from "./debug";

// Fixtures are named starting states for a workflow run. `fixtures:build`
// materializes each fixture into a Postgres template database (e.g.
// `fixture_fresh_seed`) so `CREATE DATABASE iep_control_room TEMPLATE
// fixture_fresh_seed` runs sub-second at the start of every run.
//
// Two ways to author a fixture:
//   - kind: "code"     — build function calls @iep/data migrate + seed-* scripts.
//   - kind: "sql"      — a checked-in .sql file that is psql-applied verbatim.
//                        Promoted fixtures take this form: see fixtures:promote.

export type FixtureKind =
  | {
      kind: "code";
      build: (params: {
        databaseUrl: string;
        workspaceRoot: string;
      }) => Promise<void>;
    }
  | { kind: "sql"; file: string };

export type Fixture = {
  name: string;
  // The Postgres template database name. Must match /^[A-Za-z_][A-Za-z0-9_]*$/.
  templateName: string;
  description: string;
} & FixtureKind;

// The fixture catalog grows as workflows demand new starting states.
// Phase A needs only `fresh-seed`; Phase B promotes `post-eligibility`
// from a successful Phase-A run.
export const FIXTURES: Fixture[] = [
  {
    name: "fresh-seed",
    templateName: "fixture_fresh_seed",
    description:
      "Baseline 4-persona, 6-student state mirroring seed-personas.ts " +
      "plus seed-classroom-data.ts (supports, observations, progress " +
      "reports, records-requests). This is the floor the multi-persona " +
      "journeys assume.",
    kind: "code",
    build: async ({ databaseUrl, workspaceRoot }) => {
      // Reconcile via `drizzle-kit migrate`. The snapshot lineage and
      // SQL lineage are aligned as of 0017_communications_tables; future
      // schema changes ride the standard `db:generate` → SQL file path.
      // If a fresh-DB run fails because of a missing table, the fix is
      // a new hand-written or generated migration, not a fallback to
      // `push`.
      await runPnpmScript("--filter", "@iep/data", "migrate", {
        cwd: workspaceRoot,
        env: { DATABASE_URL: databaseUrl },
      });
      await runPnpmScript("--filter", "@iep/data", "db:seed:personas", {
        cwd: workspaceRoot,
        env: { DATABASE_URL: databaseUrl },
      });
      // Classroom-data layers on top of personas (it looks up Ada Lovelace
      // by name and refuses if she's absent). Order matters: personas
      // first, then classroom-data.
      await runPnpmScript("--filter", "@iep/data", "db:seed:classroom-data", {
        cwd: workspaceRoot,
        env: { DATABASE_URL: databaseUrl },
      });
    },
  },
];

export type BuildFixturesOptions = {
  // URL whose host/port/credentials the maintenance connection inherits.
  // The database name in the URL is ignored — fixtures are materialized
  // as their own template DBs.
  baseUrl: string;
  // Workspace root (one above apps/control-room). Defaults to PWD.
  workspaceRoot?: string;
  // Optional filter — build only fixtures whose name matches.
  only?: ReadonlyArray<string>;
};

export async function buildFixtures(opts: BuildFixturesOptions): Promise<void> {
  const workspaceRoot = resolve(opts.workspaceRoot ?? process.cwd());
  const base = parseDbUrl(opts.baseUrl);
  const adminUrl = maintenanceUrl(base);

  for (const fixture of FIXTURES) {
    if (opts.only && !opts.only.includes(fixture.name)) continue;

    DEBUG("fixtures.build", "building", () => ({
      name: fixture.name,
      template: fixture.templateName,
    }));

    // Construct a URL that points at the soon-to-exist template DB.
    const fixtureUrl = swapDb(opts.baseUrl, fixture.templateName);

    // 1) Drop any prior version, recreate empty.
    await createEmpty(adminUrl, fixture.templateName);

    // 2) Apply the fixture content.
    if (fixture.kind === "code") {
      await fixture.build({ databaseUrl: fixtureUrl, workspaceRoot });
    } else {
      // For sql-file fixtures, pipe the file into psql against the new DB.
      await runPsqlFile(fixtureUrl, resolve(workspaceRoot, fixture.file));
    }

    // 3) Mark as template so CREATE DATABASE ... TEMPLATE x works.
    await markAsTemplate(adminUrl, fixture.templateName);

    DEBUG("fixtures.build", "complete", () => ({ name: fixture.name }));
  }
}

function swapDb(url: string, newDbName: string): string {
  const u = new URL(url);
  u.pathname = `/${newDbName}`;
  return u.toString();
}

function runPnpmScript(
  ...args: [string, string, string, { cwd: string; env: Record<string, string> }]
): Promise<void> {
  const [a, b, c, options] = args;
  return new Promise((resolveP, rejectP) => {
    const child = spawn("pnpm", [a, b, c], {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ["ignore", "inherit", "inherit"],
    });
    child.on("error", rejectP);
    child.on("close", (code) => {
      if (code === 0) resolveP();
      else
        rejectP(
          new Error(`pnpm ${a} ${b} ${c} exited ${code}; see stderr above`),
        );
    });
  });
}

function runPsqlFile(databaseUrl: string, file: string): Promise<void> {
  return new Promise((resolveP, rejectP) => {
    const child = spawn(
      "psql",
      ["--quiet", "--single-transaction", "--dbname", databaseUrl, "--file", file],
      { stdio: ["ignore", "inherit", "inherit"] },
    );
    child.on("error", rejectP);
    child.on("close", (code) => {
      if (code === 0) resolveP();
      else rejectP(new Error(`psql exited ${code} loading ${file}`));
    });
  });
}
