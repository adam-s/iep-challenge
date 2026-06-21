import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import postgres from "postgres";
import { DEBUG } from "./debug";

// Control-room DB lifecycle. Operates on `iep_control_room` (or whatever
// the URL points at). Lifecycle calls connect to the maintenance DB
// (usually `postgres`) so they can DROP / CREATE the target.
//
// Three operations:
//   - dropAndCreateFromTemplate(targetName, templateName)
//   - dump(targetUrl, filePath)
//   - restore(targetUrl, filePath)
//
// `dump` writes a plain-SQL dump via `pg_dump`. `restore` drops + recreates
// the empty DB, then pipes the dump into `psql`. Plain SQL (not custom
// format) is durable across pg_restore version drift and lets a human
// `cat` a snapshot to read it.

export type DbUrl = {
  raw: string;
  hostname: string;
  port: string;
  username?: string;
  password?: string;
  dbName: string;
};

export function parseDbUrl(url: string): DbUrl {
  const u = new URL(url);
  if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") {
    throw new Error(
      `Unexpected protocol ${u.protocol} in DATABASE_URL — expected postgres://...`,
    );
  }
  const dbName = u.pathname.replace(/^\//, "");
  if (!dbName) {
    throw new Error(`DATABASE_URL must include a database name: ${url}`);
  }
  return {
    raw: url,
    hostname: u.hostname,
    port: u.port || "5432",
    username: u.username || undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    dbName,
  };
}

// Build a URL pointing at the maintenance DB (`postgres` by default) so we
// can DROP / CREATE the target without being connected to it.
export function maintenanceUrl(target: DbUrl, maintenanceDb = "postgres"): string {
  const auth =
    target.username && target.password
      ? `${target.username}:${encodeURIComponent(target.password)}@`
      : target.username
        ? `${target.username}@`
        : "";
  return `postgres://${auth}${target.hostname}:${target.port}/${maintenanceDb}`;
}

// Quoted identifier for SQL. Postgres uses double quotes; embedded
// double-quotes are doubled. We restrict names elsewhere — this is a
// belt-and-braces escape for `CREATE DATABASE "x" TEMPLATE "y"`.
function quoteIdent(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(
      `Invalid identifier "${name}" — control-room DB and template names must match /^[A-Za-z_][A-Za-z0-9_]*$/`,
    );
  }
  return `"${name}"`;
}

// Refuse to drop anything that isn't a recognized control-room target.
// Drive-a-run dropAndCreateFromTemplate's blast radius is the whole DB —
// if the URL accidentally points at the dev DB (iep_app), the operator
// loses every seed (including the persona fixtures the control-room
// preview iframe depends on). Whitelist by name prefix so parallel
// suffixes (iep_control_room_2, _ci, _scratch) still work but the dev
// DB and any other named DB on the host are protected.
const CONTROL_ROOM_DB_PREFIX = "iep_control_room";
export function assertSafeTargetDb(targetUrl: string): void {
  const { dbName } = parseDbUrl(targetUrl);
  if (
    dbName !== CONTROL_ROOM_DB_PREFIX &&
    !dbName.startsWith(`${CONTROL_ROOM_DB_PREFIX}_`)
  ) {
    throw new Error(
      `Refusing to drop database "${dbName}": only databases named "${CONTROL_ROOM_DB_PREFIX}" or "${CONTROL_ROOM_DB_PREFIX}_*" can be control-room targets. ` +
        `Set IEP_CONTROL_ROOM_DATABASE_URL to a URL ending in /${CONTROL_ROOM_DB_PREFIX}.`,
    );
  }
}

export async function dropAndCreateFromTemplate(
  targetUrl: string,
  templateName: string,
): Promise<void> {
  // Defense-in-depth: callers should pre-check, but the lowest-level
  // function refuses too so no caller can bypass.
  assertSafeTargetDb(targetUrl);
  const target = parseDbUrl(targetUrl);
  const sql = postgres(maintenanceUrl(target), {
    max: 1,
    prepare: false,
  });
  try {
    DEBUG("db.lifecycle", "drop+create from template", () => ({
      target: target.dbName,
      template: templateName,
    }));
    // Terminate any connections to the target so DROP DATABASE succeeds.
    await sql`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = ${target.dbName} AND pid <> pg_backend_pid()
    `;
    // Same for the template — CREATE DATABASE ... TEMPLATE blocks if
    // anyone is connected to the template.
    await sql`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = ${templateName} AND pid <> pg_backend_pid()
    `;
    await sql.unsafe(`DROP DATABASE IF EXISTS ${quoteIdent(target.dbName)}`);
    await sql.unsafe(
      `CREATE DATABASE ${quoteIdent(target.dbName)} TEMPLATE ${quoteIdent(templateName)}`,
    );
  } finally {
    await sql.end({ timeout: 1 });
  }
}

// Marks an existing database as a template (so CREATE DATABASE ... TEMPLATE
// can clone from it). Called by `fixtures:build` after seeding a fixture DB.
export async function markAsTemplate(
  targetUrl: string,
  templateName: string,
): Promise<void> {
  const target = parseDbUrl(targetUrl);
  const sql = postgres(maintenanceUrl(target), {
    max: 1,
    prepare: false,
  });
  try {
    DEBUG("db.lifecycle", "mark as template", () => ({ templateName }));
    await sql`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = ${templateName} AND pid <> pg_backend_pid()
    `;
    await sql.unsafe(
      `ALTER DATABASE ${quoteIdent(templateName)} IS_TEMPLATE TRUE`,
    );
  } finally {
    await sql.end({ timeout: 1 });
  }
}

export async function createEmpty(
  targetUrl: string,
  newDbName: string,
): Promise<void> {
  const target = parseDbUrl(targetUrl);
  const sql = postgres(maintenanceUrl(target), { max: 1, prepare: false });
  try {
    await sql`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = ${newDbName} AND pid <> pg_backend_pid()
    `;
    // A previous successful build flipped datistemplate=true via
    // markAsTemplate; DROP DATABASE refuses to drop a template DB.
    // Clear the flag first so the rebuild succeeds without manual
    // intervention. UPDATE pg_database is the only path — there's no
    // `ALTER DATABASE … IS_TEMPLATE FALSE` direct syntax that drops
    // outstanding connection counts the same way.
    await sql.unsafe(
      `UPDATE pg_database SET datistemplate = false WHERE datname = '${newDbName.replace(/'/g, "''")}'`,
    );
    await sql.unsafe(`DROP DATABASE IF EXISTS ${quoteIdent(newDbName)}`);
    await sql.unsafe(`CREATE DATABASE ${quoteIdent(newDbName)}`);
  } finally {
    await sql.end({ timeout: 1 });
  }
}

// pg_dump → plain SQL. Run as a child process so we don't need a
// pure-JS dump implementation. The orchestrator process inherits PG*
// env vars when configured; we also pass --dbname=$URL explicitly so the
// URL form (including auth) is honored.
export async function dump(targetUrl: string, filePath: string): Promise<void> {
  DEBUG("db.lifecycle", "pg_dump", () => ({ filePath }));
  const { stdout } = await run("pg_dump", [
    "--no-owner",
    "--no-privileges",
    "--format=plain",
    `--dbname=${targetUrl}`,
  ]);
  await writeFile(filePath, stdout);
}

// pg_restore by piping the dump SQL into psql. (`pg_restore` itself only
// reads custom/tar formats; for plain SQL we use psql.) We drop+create
// the empty target first so the restore lands on a clean slate.
export async function restore(targetUrl: string, filePath: string): Promise<void> {
  DEBUG("db.lifecycle", "restore", () => ({ filePath }));
  const target = parseDbUrl(targetUrl);
  await createEmpty(targetUrl, target.dbName);
  const sql = await readFile(filePath, "utf8");
  await runWithStdin("psql", ["--quiet", "--dbname", targetUrl], sql);
}

// Internal: spawn a child process, collect stdout/stderr, await exit.
function run(
  cmd: string,
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk.toString("utf8")));
    child.stderr.on("data", (chunk) => (stderr += chunk.toString("utf8")));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(`${cmd} exited ${code}: ${stderr.trim() || "(no stderr)"}`),
        );
      }
    });
  });
}

function runWithStdin(
  cmd: string,
  args: string[],
  stdin: string,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk.toString("utf8")));
    child.stderr.on("data", (chunk) => (stderr += chunk.toString("utf8")));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(`${cmd} exited ${code}: ${stderr.trim() || "(no stderr)"}`),
        );
      }
    });
    child.stdin.write(stdin);
    child.stdin.end();
  });
}
