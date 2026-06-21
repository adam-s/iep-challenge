/**
 * Host boot — single point where createHost + activate runs.
 *
 * Cached on globalThis via hmrSingleton so Next.js HMR doesn't leak
 * a fresh host (and a fresh sqlite file handle) on every dev reload.
 *
 * Responsibilities:
 *   - construct a host from the plugin list
 *   - activate plugins (which register their contributed extensions)
 *   - serve plugin-contributed pages through the catch-all
 *   - report health
 *   - wire the dev-grade service impls: DevPersonaSwitcher (identity +
 *     auth, via an unsigned `viewerId` cookie), InMemoryAuditWriter,
 *     InMemoryCache, and a Filesystem/InMemory config Source.
 *
 * Those service impls are DEV-grade and swappable at the seams
 * (@plugin/service-auth, @plugin/runtime, @plugin/service-cache):
 * production must sign/session-back auth and swap a durable audit sink
 * for the in-memory writer.
 */
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import Database, { type Database as BetterSqlite3Database } from "better-sqlite3";
import {
  drizzle,
  type BetterSQLite3Database,
} from "drizzle-orm/better-sqlite3";
import {
  activate,
  applySqliteSchema,
  createHost,
  FilesystemSource,
  hmrSingleton,
  InMemoryAuditWriter,
  InMemorySource,
  Mutator,
  setHostScopeProvider,
  setHostServerActionRunner,
  snapshotStoreTables,
  type HostInstance,
  type Source,
} from "@plugin/runtime";
import { InMemoryCache } from "@plugin/service-cache";
import { HealthChecker } from "@plugin/service-root-health";
import { registerHostUIRoots, type RouteBindings } from "@plugin/ui";
import { documentApiRef, type DocumentApi } from "@plugin/document";
import {
  identityApiRef,
  loggerApiRef,
  type IdentityApi,
  type LoggerApi,
} from "@plugin/core";
import {
  DevPersonaSwitcher,
  type AuthService,
  type DirectoryProvider,
} from "@plugin/service-auth";
import { cookies } from "next/headers";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import type { DirectoryApi } from "@plugin/plugin-directory";
import { plugins } from "./plugins.js";

interface CachedHost {
  instance: HostInstance;
  mutator: Mutator;
  source: Source;
  cache: InMemoryCache;
  health: HealthChecker;
  auth: AuthService;
  documents: DocumentApi;
  db: BetterSQLite3Database;
  sqlite: BetterSqlite3Database;
  routeBindings: RouteBindings;
}

const hostSlot = hmrSingleton<{ promise: Promise<CachedHost> | undefined }>(
  "apps/host.cached",
  () => ({ promise: undefined }),
);

setHostScopeProvider(async () => {
  const cached = await getHost();
  return { hostRegistry: cached.instance.apiRegistry };
});

const CONFIG_LAYER_IDS = ["federal", "state", "district", "school"] as const;

function defaultSource(): Source {
  const configDir =
    process.env["CONFIG_DIR"] ?? join(process.cwd(), "config");
  if (configDir.length === 0) {
    return new InMemorySource([]);
  }
  return new FilesystemSource({
    rootDir: configDir,
    layerIds: CONFIG_LAYER_IDS,
  });
}

const ROUTE_BINDINGS: RouteBindings = Object.freeze({});

// Memoize the in-flight boot PROMISE on the HMR-pinned slot — not just the
// resolved value. getHost is async and its first await (activate) happens
// long before the slot would be populated; the root layout and the page
// render concurrently and both call getHost on a cold slot. Caching only
// the resolved value let both pass the undefined check and each run a full
// boot — a second new Database() whose SQLite/WAL handle is then orphaned
// (never closed), repeating on every HMR reset (the exact resource-leak
// class CLAUDE.md calls out). Storing the promise synchronously, before any
// await, means a concurrent caller in the same tick awaits the same boot.
export function getHost(source?: Source): Promise<CachedHost> {
  const slot = hostSlot.read();
  if (slot.promise !== undefined) return slot.promise;
  const booting = bootHost(source);
  slot.promise = booting;
  // A rejected boot must not be cached forever — clear the slot so a later
  // request can retry instead of replaying the failure.
  booting.catch(() => {
    if (slot.promise === booting) slot.promise = undefined;
  });
  return booting;
}

async function bootHost(source?: Source): Promise<CachedHost> {
  const resolvedSource = source ?? defaultSource();
  const validated = createHost({
    plugins: [...plugins],
    source: resolvedSource,
  });
  const cache = new InMemoryCache();
  const auditWriter = new InMemoryAuditWriter();

  const databaseUrl = process.env["DATABASE_URL"];
  const sqlitePath = (() => {
    if (databaseUrl !== undefined && databaseUrl.length > 0) {
      return databaseUrl.startsWith("file:")
        ? databaseUrl.slice("file:".length)
        : databaseUrl;
    }
    return join(process.cwd(), ".data", "plugin_host.sqlite");
  })();
  mkdirSync(join(sqlitePath, ".."), { recursive: true });
  const sqlite = new Database(sqlitePath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db: BetterSQLite3Database = drizzle(sqlite);

  // Framework-level schema: the state-machine snapshot store is
  // substrate-shared by every plugin that uses xstate, so its table
  // lives in the runtime package and is applied here before plugins
  // activate.
  applySqliteSchema(db, snapshotStoreTables);

  const identityHolder: { current: IdentityApi | null } = { current: null };
  const instance = await activate(validated, {
    resolverCache: cache,
    auditWriter,
    dbClient: db,
    principalResolver: async () => {
      const id = identityHolder.current;
      if (id === null) return undefined;
      const persona = await id.getActivePersona();
      if (persona === undefined || persona === null) return undefined;
      return { personId: persona.id, kind: persona.kind };
    },
  });
  registerHostUIRoots(instance.extensionRegistry);

  
  
  const documents = instance.apiRegistry.get(documentApiRef);
  const mutator = new Mutator(resolvedSource, validated);

  

  

  if (process.env["NODE_ENV"] === "production") {
    throw new Error(
      "DevPersonaSwitcher is dev-only — cookies are unsigned. " +
        "Production deployments must wire a signed-cookie/session-backed " +
        "auth impl before this boot path runs. " +
        "See @plugin/service-auth for the seam.",
    );
  }

  

  
  
  const directoryApi = instance.apiRegistry.get(directoryApiRef) as
    | DirectoryApi
    | undefined;
  if (directoryApi === undefined) {
    throw new Error(
      "boot.ts: plugin-directory did not register directoryApiRef. Check plugins.ts.",
    );
  }
  const directoryProvider: DirectoryProvider = {
    list: () => directoryApi.listPersonas(),
    getById: (id) => {
      const party = directoryApi.getById(id);
      if (party === undefined || !party.personaCapable) return undefined;
      return {
        id: party.id,
        kind: party.kind,
        displayName: party.displayName,
      };
    },
  };
  const auth = new DevPersonaSwitcher({ provider: directoryProvider });

  
  
  const identityImpl: IdentityApi = {
    async getActivePersona() {
      const cookieStore = await cookies();
      const persona = await auth.getCurrentPersona({
        cookies: {
          get(name) {
            const c = cookieStore.get(name);
            return c === undefined ? undefined : { value: c.value };
          },
        },
      });
      return persona === null ? undefined : persona;
    },
    async listAvailablePersonas() {
      return await auth.listAvailablePersonas();
    },
  };
  instance.apiRegistry.register(identityApiRef, identityImpl);
  identityHolder.current = identityImpl;

  

  
  
  setHostServerActionRunner({
    run: (qualifiedName, input, opts) =>
      instance.serverActionRegistry.run(qualifiedName, input, opts),
  });

  const loggerImpl: LoggerApi = {
    info(message, fields) {
      const tail = fields !== undefined ? ` ${JSON.stringify(fields)}` : "";
      console.log(`[host] info: ${message}${tail}`);
    },
    warn(message, fields) {
      const tail = fields !== undefined ? ` ${JSON.stringify(fields)}` : "";
      console.warn(`[host] warn: ${message}${tail}`);
    },
    error(message, fields) {
      const tail = fields !== undefined ? ` ${JSON.stringify(fields)}` : "";
      console.error(`[host] error: ${message}${tail}`);
    },
  };
  instance.apiRegistry.register(loggerApiRef, loggerImpl);

  const health = new HealthChecker();
  health.register("source", async () => {
    try {
      await resolvedSource.fingerprint();
      return { status: "ok" };
    } catch (err) {
      return {
        status: "fail",
        message: err instanceof Error ? err.message : String(err),
      };
    }
  });
  health.register("plugins", () => ({
    status: instance.activationOrder.length > 0 ? "ok" : "degraded",
    message: `${String(instance.activationOrder.length)} plugin(s) activated`,
  }));
  health.register("database", () => {
    try {
      const r = sqlite.prepare("SELECT 1 AS ok").get() as
        | { ok: number }
        | undefined;
      return r?.ok === 1
        ? { status: "ok", message: `sqlite reachable (${sqlitePath})` }
        : { status: "degraded", message: "unexpected probe shape" };
    } catch (err) {
      return {
        status: "fail",
        message: err instanceof Error ? err.message : String(err),
      };
    }
  });
  const cached: CachedHost = {
    instance,
    mutator,
    source: resolvedSource,
    cache,
    health,
    auth,
    documents,
    db,
    sqlite,
    routeBindings: ROUTE_BINDINGS,
  };
  return cached;
}

export function resetHostCache(): void {
  hostSlot.reset();
}
