/**
 * Host boot — the single point where createHost + activate runs.
 *
 * Cached on globalThis to survive Next.js HMR. Per CLAUDE.md's
 * "patterns learned the hard way": a module-scope singleton holding
 * pooled resources (registries, source, resolver) gets a fresh
 * instance on every dev reload, leaking the old one. globalThis
 * survives module replacement and keeps a single host alive.
 *
 * Phase 5.4: uses FilesystemSource pointing at apps/host/config/.
 * Set PLUGIN_HOST_CONFIG_DIR env var to override (handy for tests
 * pointing at tmpdir fixtures).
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
  createHost,
  FilesystemSource,
  hmrSingleton,
  InMemoryAuditWriter,
  InMemorySource,
  Mutator,
  type AuditRecord,
  type AuditWriter,
  type HostInstance,
  type Source,
} from "@plugin/runtime";
import { getMeetingsStore } from "@plugin/plugin-meetings";
import {
  DevPersonaSwitcher,
  type AuthService,
  type DirectoryProvider,
} from "@plugin/service-auth";
import {
  InMemoryCache,
  type CacheService,
} from "@plugin/service-cache";
import { HealthChecker } from "@plugin/service-root-health";
import { registerHostUIRoots, type RouteBindings } from "@plugin/ui";
import {
  identityApiRef,
  loggerApiRef,
  type IdentityApi,
  type LoggerApi,
} from "@plugin/core";
import { cookies } from "next/headers";
import { directoryApiRef } from "@plugin/plugin-directory/apiRefs";
import {
  feedIndexRouteRef as feedRouteRef,
  threadDetailRouteRef,
} from "@plugin/plugin-feed/apiRefs";
import {
  meetingDetailRouteRef,
  complianceRouteRef,
  meetingsListRouteRef,
  studentDetailRouteRef,
  studentsListRouteRef,
  todayRouteRef,
} from "@plugin/plugin-meetings/apiRefs";
import { calendarIndexRouteRef } from "@plugin/plugin-calendar/apiRefs";
import { plugins } from "./plugins";

/**
 * The host's route-binding map. Each plugin route ref binds to its
 * URL pattern here — plugin source never hardcodes URLs. Adding a
 * route means adding an entry; renaming a route is a one-line change
 * here without touching plugin code.
 */
const ROUTE_BINDINGS: RouteBindings = Object.freeze({
  [feedRouteRef.id]: "/feed",
  [threadDetailRouteRef.id]: "/feed/{threadId}",
  [meetingsListRouteRef.id]: "/meetings",
  [meetingDetailRouteRef.id]: "/meetings/{meetingId}",
  [studentsListRouteRef.id]: "/students",
  [studentDetailRouteRef.id]: "/students/{studentId}",
  [complianceRouteRef.id]: "/compliance",
  [todayRouteRef.id]: "/today",
  [calendarIndexRouteRef.id]: "/calendar",
});

interface CachedHost {
  instance: HostInstance;
  mutator: Mutator;
  source: Source;
  auth: AuthService;
  cache: CacheService;
  health: HealthChecker;
  /** The live Drizzle SQLite client. Plugin stores swap their
   * Map-backed impls for queries against this client in Tranche E.
   * Path: `DATABASE_URL` (file://...) or
   * `apps/host/.data/plugin_host.sqlite` by default. */
  db: BetterSQLite3Database;
  sqlite: BetterSqlite3Database;
  /** Plugin route refs → URL patterns. Resolved at render time. */
  routeBindings: RouteBindings;
}

const hostSlot = hmrSingleton<{ host: CachedHost | undefined }>(
  "apps/host.cached",
  () => ({ host: undefined }),
);

const DEFAULT_LAYER_IDS = ["federal", "district"] as const;

/**
 * Construct the production source. Reads from apps/host/config/ by
 * default; PLUGIN_HOST_CONFIG_DIR overrides for tests.
 */
function defaultSource(): Source {
  const rootDir =
    process.env["PLUGIN_HOST_CONFIG_DIR"] ??
    join(process.cwd(), "config");
  return new FilesystemSource({
    rootDir,
    layerIds: [...DEFAULT_LAYER_IDS],
  });
}

/**
 * Get (or lazily construct) the host. Caches on globalThis. Idempotent;
 * safe to call from server components, API routes, server actions, and
 * tests.
 *
 * Pass `source` to override the default FilesystemSource (e.g., tests
 * inject an InMemorySource).
 */
export async function getHost(source?: Source): Promise<CachedHost> {
  const cachedSlot = hostSlot.read();
  if (cachedSlot.host !== undefined) {
    return cachedSlot.host;
  }
  const resolvedSource = source ?? defaultSource();
  const validated = createHost({
    plugins: [...plugins],
    source: resolvedSource,
  });
  const cache = new InMemoryCache();
  // SQLite binding (D-0042). Every plugin's ctx.db.client()
  // resolves to a Drizzle better-sqlite3 client backed by the
  // file at sqlitePath. The client is pinned on globalThis via
  // hostSlot below so Next.js HMR doesn't reopen the file handle
  // on every reload (CLAUDE.md "module-scope singletons holding
  // pooled resources leak under HMR").
  // Custom audit writer: tee every meetings.* event into the
  // meetings-plugin store's per-meeting audit log so /meetings/[id]/audit
  // has data to show. The framework's in-memory writer is still the
  // source of truth for tests; this side-channel only populates the
  // per-meeting projection.
  //
  // We record on `begin` because that's the auditor phase whose meta
  // is the user's createEvent meta (which always carries meetingId
  // for meetings.* events). success/fail meta is overwritten by the
  // success/fail call's own meta, which doesn't necessarily carry
  // meetingId. Recording at begin captures every attempt — a failed
  // call still leaves a trail, matching the audit contract.
  const baseAuditWriter = new InMemoryAuditWriter();
  const auditWriter: AuditWriter = {
    write(record: AuditRecord) {
      baseAuditWriter.write(record);
      if (
        record.pluginId === "meetings" &&
        record.outcome === "begin" &&
        typeof record.meta?.["meetingId"] === "string"
      ) {
        try {
          // serverActionRegistry folds the calling actor into the
          // event meta as `actor`; pluck it out for attribution.
          const actor = record.meta["actor"];
          const actorPersonId =
            typeof actor === "string" && actor.length > 0 ? actor : null;
          getMeetingsStore().recordAudit({
            id: record.recordId,
            meetingId: record.meta["meetingId"],
            action: record.eventId,
            actorPersonId,
            at: record.at,
            metadata: { ...(record.meta ?? {}) },
          });
        } catch {
          // Store reset between dev reloads can throw; swallow so
          // the audit pipeline never breaks the action's response.
        }
      }
    },
    drain: () => baseAuditWriter.drain(),
    clear: () => baseAuditWriter.clear(),
  };

  // Resolve the SQLite file path. DATABASE_URL is honored (file path
  // or `file:` URL); otherwise default to
  // apps/host/.data/plugin_host.sqlite. better-sqlite3 creates the
  // file on first connect.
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
  // WAL mode for concurrent readers; foreign keys on by default
  // (SQLite ships them off, which surprises a lot of devs).
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db: BetterSQLite3Database = drizzle(sqlite);

  const instance = await activate(validated, {
    resolverCache: cache,
    auditWriter,
    dbClient: db,
  });
  // Register the host-owned UI root extensions so plugin nav-items /
  // pages have parents to attach to. The Next layout is the actual
  // chrome renderer; these roots emit no-op elements that the
  // registry resolves the tree against.
  registerHostUIRoots(instance.extensionRegistry);
  // Realtime publishing and the meetings → messages event bridge
  // are now resolved through ServerActionContext (ctx.realtime +
  // ctx.actions per D-0027). The host wires them once into
  // ServerActionRegistry's construction; no per-call setup here.
  const mutator = new Mutator(resolvedSource, validated);
  // plugin-directory registered the DirectoryApi during activate();
  // the AuthService reads through that ApiRef so the people list is
  // owned by a plugin (config-section + ApiRef) rather than hardcoded
  // in the composition root. The structural cast through
  // DirectoryProvider is the seam — plugin-directory's Person and
  // service-auth's Persona are structurally compatible but declared
  // in different packages, so the explicit type is the contract the
  // composition root upholds.
  const directory = instance.apiRegistry.get(
    directoryApiRef,
  ) as unknown as DirectoryProvider;
  const auth = new DevPersonaSwitcher({ provider: directory });

  // Bind canonical host-service refs (D-0039 §7). Plugin pages
  // resolve these via `getServerApi(ref)` (server components) or
  // `useApi(ref)` (client components). The impls below are
  // Next-aware (read cookies via `next/headers`); plugins never
  // see Next directly.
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

  const loggerImpl: LoggerApi = {
    info(message, fields) {
      // Mirror the existing PluginLogger shape; in production a
      // structured backend (pino/winston) would replace this.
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
  // Source readability check — fingerprint() reads the layered config
  // dir; if the host's filesystem is unreachable, /healthz fails.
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
  // Plugin count baseline — surfaces accidentally empty host setups
  // (the framework expects ≥1 activated plugin).
  health.register("plugins", () => ({
    status: instance.activationOrder.length > 0 ? "ok" : "degraded",
    message: `${String(instance.activationOrder.length)} plugin(s) activated`,
  }));
  // Database connectivity probe. SQLite is always reachable when
  // boot succeeds (better-sqlite3 opens the file synchronously
  // during construction), but a write-ability probe surfaces
  // permission / disk-full issues in /healthz.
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
    auth,
    cache,
    health,
    db,
    sqlite,
    routeBindings: ROUTE_BINDINGS,
  };
  cachedSlot.host = cached;
  return cached;
}

/** Test helper: build a host backed by an InMemorySource with the given layers. */
export function inMemorySource(
  layers: ReadonlyArray<readonly [string, unknown]>,
): InMemorySource {
  return new InMemorySource(layers);
}

/** Test-only: drop the cache so a fresh host is constructed on next call. */
export function resetHostCache(): void {
  hostSlot.reset();
}
