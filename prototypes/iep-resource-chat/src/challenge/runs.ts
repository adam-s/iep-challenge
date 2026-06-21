import fs from "node:fs";
import path from "node:path";
import {
  differentiationRunOutputSchema,
  type DifferentiationRunOutput,
} from "./schemas";

// Run storage
//
// Default mode is file-backed: each saved run is persisted as
// `<runId>.json` under `DIFFERENTIATION_RUNS_DIR` (defaults to
// `<cwd>/.differentiation-runs`). Tests opt into pure in-memory by
// setting `DIFFERENTIATION_RUNS_DIR=:memory:`.
//
// Hydration happens lazily on first access so the env var is read after
// any test stubs land. The in-memory Map is the LRU surface; the disk is
// the durable mirror, evicted in lockstep.

const MEMORY_TOKEN = ":memory:";
const MAX_RUNS = Number(process.env.DIFFERENTIATION_RUNS_LRU ?? 100);

interface RunsStore {
  hydrate(into: Map<string, DifferentiationRunOutput>): void;
  save(run: DifferentiationRunOutput): void;
  evict(runId: string): void;
}

class MemoryStore implements RunsStore {
  hydrate() {}
  save() {}
  evict() {}
}

class FileStore implements RunsStore {
  constructor(private readonly dir: string) {}

  hydrate(into: Map<string, DifferentiationRunOutput>) {
    if (!fs.existsSync(this.dir)) return;
    const files = fs
      .readdirSync(this.dir)
      .filter((f) => f.endsWith(".json") && !f.endsWith(".tmp.json"));
    // mtime ascending so the most-recent run lands last in insertion order
    // and `getLatest` works without further sorting.
    const items = files
      .map((f) => ({
        f,
        mtime: fs.statSync(path.join(this.dir, f)).mtimeMs,
      }))
      .sort((a, b) => a.mtime - b.mtime);

    for (const { f } of items) {
      try {
        const raw = fs.readFileSync(path.join(this.dir, f), "utf8");
        const parsed = differentiationRunOutputSchema.parse(JSON.parse(raw));
        into.set(parsed.runId, parsed);
      } catch {
        // A corrupt file shouldn't bring the server down. Skip it; a
        // future write to the same runId will replace it.
      }
    }
  }

  save(run: DifferentiationRunOutput) {
    if (!fs.existsSync(this.dir)) fs.mkdirSync(this.dir, { recursive: true });
    const file = path.join(this.dir, `${run.runId}.json`);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(run, null, 2));
    // Rename is atomic on POSIX; readers either see the old file or the
    // new one, never a half-written one.
    fs.renameSync(tmp, file);
  }

  evict(runId: string) {
    const file = path.join(this.dir, `${runId}.json`);
    if (fs.existsSync(file)) {
      try {
        fs.unlinkSync(file);
      } catch {
        // If eviction races with another process, swallow; the LRU bound
        // is best-effort, not a correctness invariant.
      }
    }
  }
}

const runs = new Map<string, DifferentiationRunOutput>();
let store: RunsStore | null = null;
let hydrated = false;

type RunsSubscriber = () => void;
const subscribers = new Set<RunsSubscriber>();

function getStore(): RunsStore {
  if (store) return store;
  const dir = process.env.DIFFERENTIATION_RUNS_DIR;
  const resolved =
    dir === undefined
      ? path.join(process.cwd(), ".differentiation-runs")
      : dir;
  if (resolved === MEMORY_TOKEN || resolved === "") {
    store = new MemoryStore();
  } else {
    store = new FileStore(resolved);
  }
  return store;
}

function ensureHydrated() {
  if (hydrated) return;
  hydrated = true;
  getStore().hydrate(runs);
}

export function saveDifferentiationRun(run: DifferentiationRunOutput) {
  ensureHydrated();
  // Re-insert so Map preserves insertion order = LRU recency.
  if (runs.has(run.runId)) runs.delete(run.runId);
  runs.set(run.runId, run);
  getStore().save(run);
  while (runs.size > MAX_RUNS) {
    const oldest = runs.keys().next().value;
    if (oldest === undefined) break;
    runs.delete(oldest);
    getStore().evict(oldest);
  }
  for (const cb of subscribers) {
    try {
      cb();
    } catch {
      // Subscriber failure must not corrupt the save. The MCP server uses
      // this only to invalidate its resource cache; a missed notification
      // is recoverable on the client's next list refresh.
    }
  }
  return run;
}

export function getDifferentiationRun(runId: string) {
  ensureHydrated();
  return runs.get(runId) ?? null;
}

export function getLatestDifferentiationRun() {
  ensureHydrated();
  const latestRunId = Array.from(runs.keys()).at(-1);
  return latestRunId ? runs.get(latestRunId) ?? null : null;
}

export function listDifferentiationRuns(): DifferentiationRunOutput[] {
  ensureHydrated();
  return Array.from(runs.values());
}

export function subscribeToDifferentiationRuns(cb: RunsSubscriber): () => void {
  subscribers.add(cb);
  return () => subscribers.delete(cb);
}

// Test-only: drop the in-memory cache and force re-hydration on next access.
// Production callers should never need this; the store is a process-wide
// singleton intentionally.
export function _resetDifferentiationRunsForTests() {
  runs.clear();
  subscribers.clear();
  store = null;
  hydrated = false;
}
