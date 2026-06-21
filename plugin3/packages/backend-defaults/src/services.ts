/**
 * The default implementations of the core services. Each is a plain
 * ServiceFactory; createBackend bundles them. Swap any by registering a
 * factory for the same ref after the defaults (last wins).
 */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { readConfig, type Config } from "@keystone/config";
import { evaluate } from "@keystone/rights";
import {
  coreServices,
  createServiceFactory,
  type AnyServiceFactory,
  type AccessControlService,
  type AuditEvent,
  type AuditorService,
  type AuthService,
  type DeadlineNotice,
  type DeadlineSpec,
  type DeadlinesService,
  type StoredDeadline,
  type DatabaseService,
  type DrizzleClient,
  type HttpRouterService,
  type LifecycleService,
  type LoggerService,
  type EventsService,
  type PluginMetadataService,
  type Principal,
  type RootConfigResolutionService,
  type StoredAuditEvent,
} from "@keystone/backend-plugin-api";
import type { RootLifecycleController } from "@keystone/backend-app-api";
import { rootHttpRouterServiceRef, type RootHttpRouterService } from "./rootHttpRouter.js";

type LogLevel = "error" | "warn" | "info" | "debug";

function makeLogger(meta: Record<string, unknown>): LoggerService {
  const emit = (level: LogLevel, message: string, extra?: Record<string, unknown>) => {
    const fields = { ...meta, ...extra };
    const suffix = Object.keys(fields).length > 0 ? ` ${JSON.stringify(fields)}` : "";
    // eslint-disable-next-line no-console
    console[level](`[${level}] ${message}${suffix}`);
  };
  return {
    error: (m, e) => emit("error", m, e),
    warn: (m, e) => emit("warn", m, e),
    info: (m, e) => emit("info", m, e),
    debug: (m, e) => emit("debug", m, e),
    child: (extra) => makeLogger({ ...meta, ...extra }),
  };
}

/** Collects startup/shutdown hooks and fires them; satisfies RootLifecycleController. */
export class LifecycleController implements RootLifecycleController {
  readonly #startup: Array<() => void | Promise<void>> = [];
  readonly #shutdown: Array<() => void | Promise<void>> = [];
  addStartupHook(fn: () => void | Promise<void>): void {
    this.#startup.push(fn);
  }
  addShutdownHook(fn: () => void | Promise<void>): void {
    this.#shutdown.push(fn);
  }
  async startup(): Promise<void> {
    for (const fn of this.#startup) await fn();
  }
  async shutdown(): Promise<void> {
    for (const fn of [...this.#shutdown].reverse()) await fn();
  }
}

export interface DefaultServiceOptions {
  readonly config: Config;
  readonly app: Hono;
  readonly events: EventsService;
}

export function defaultServiceFactories(options: DefaultServiceOptions): AnyServiceFactory[] {
  const config = options.config;
  const rootLogger = makeLogger({});
  const lifecycleController = new LifecycleController();

  return [
    createServiceFactory({
      service: coreServices.rootConfig,
      factory: () => config,
    }),
    // Default (empty) resolution — the boot engine (backend-app-api) overrides
    // this with the real schema-resolved config once all plugins are known.
    createServiceFactory({
      service: coreServices.rootConfigResolution,
      factory: () =>
        ({ sections: {}, provenance: new Map(), frontend: {} }) satisfies RootConfigResolutionService,
    }),
    // Plugin-scoped, schema-resolved config: each plugin sees only its own
    // validated/defaulted/floored section (or an empty Config if it has none).
    createServiceFactory({
      service: coreServices.config,
      deps: { resolution: coreServices.rootConfigResolution, meta: coreServices.pluginMetadata },
      factory: ({ resolution, meta }) => {
        const section = (resolution as RootConfigResolutionService).sections[
          (meta as PluginMetadataService).getId()
        ];
        const data =
          typeof section === "object" && section !== null && !Array.isArray(section)
            ? (section as Record<string, unknown>)
            : {};
        return readConfig(data);
      },
    }),
    createServiceFactory({
      service: coreServices.rootLogger,
      factory: () => rootLogger,
    }),
    createServiceFactory({
      service: coreServices.rootLifecycle,
      factory: () => lifecycleController,
    }),
    createServiceFactory({
      service: coreServices.events,
      factory: () => options.events,
    }),
    createServiceFactory({
      service: rootHttpRouterServiceRef,
      factory: () =>
        ({
          app: options.app,
          mount: (path, router) => {
            options.app.route(path, router);
          },
        }) satisfies RootHttpRouterService,
    }),

    // plugin-scoped
    createServiceFactory({
      service: coreServices.logger,
      deps: { root: coreServices.rootLogger, meta: coreServices.pluginMetadata },
      factory: ({ root, meta }) =>
        (root as LoggerService).child({ plugin: (meta as PluginMetadataService).getId() }),
    }),
    createServiceFactory({
      service: coreServices.lifecycle,
      deps: { root: coreServices.rootLifecycle },
      factory: ({ root }) => root as LifecycleService,
    }),
    createServiceFactory({
      service: coreServices.database,
      deps: { config: coreServices.rootConfig, lifecycle: coreServices.rootLifecycle },
      createRootContext: ({ config: cfg, lifecycle }) => {
        const path = (cfg as Config).getOptionalString("backend.database.path") ?? ":memory:";
        if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
        const sqlite = new Database(path);
        sqlite.pragma("journal_mode = WAL");
        const client = drizzle(sqlite) as DrizzleClient;
        (lifecycle as { addShutdownHook(fn: () => void): void }).addShutdownHook(() => sqlite.close());
        return { client };
      },
      factory: (_deps, ctx: { client: DrizzleClient }) =>
        ({ getClient: async () => ctx.client }) satisfies DatabaseService,
    }),
    createServiceFactory({
      service: coreServices.httpRouter,
      deps: { root: rootHttpRouterServiceRef, meta: coreServices.pluginMetadata },
      factory: ({ root, meta }) => {
        const rootRouter = root as RootHttpRouterService;
        const pluginId = (meta as PluginMetadataService).getId();
        return {
          use: (router) => rootRouter.mount(`/api/${pluginId}`, router),
        } satisfies HttpRouterService;
      },
    }),

    // ── identity / access-control / audit ──────────────────────────────────
    createServiceFactory({
      // Dev auth: read the persona from the `x-keystone-persona` header (a JSON
      // {id,kind}). Prod (cookie/session) swaps in behind this same seam.
      //
      // SECURITY: the header is fully attacker-controlled, so this trusts it
      // ONLY in dev/test. In production it fails CLOSED (returns no principal →
      // every protectedProcedure 401s) unless KS_DEV_AUTH=true is set on purpose,
      // so forgetting to swap the real auth impl can't silently grant "anyone is
      // administrator". A real auth service replaces this factory entirely.
      service: coreServices.auth,
      factory: () => {
        const trustHeader =
          process.env["NODE_ENV"] !== "production" || process.env["KS_DEV_AUTH"] === "true";
        if (!trustHeader) {
          // eslint-disable-next-line no-console
          console.warn(
            "[keystone] dev header auth is DISABLED in production (no real auth service registered) — all requests are anonymous. Register a real coreServices.auth factory, or set KS_DEV_AUTH=true to opt in (UNSAFE).",
          );
        }
        return {
          principalFromHeaders(headers) {
            if (!trustHeader) return undefined;
            const raw = headers.get("x-keystone-persona");
            if (raw === null || raw === undefined || raw === "") return undefined;
            try {
              const p: unknown = JSON.parse(raw);
              if (
                typeof p === "object" &&
                p !== null &&
                typeof (p as Principal).id === "string" &&
                typeof (p as Principal).kind === "string"
              ) {
                return { id: (p as Principal).id, kind: (p as Principal).kind };
              }
            } catch {
              // malformed header → anonymous
            }
            return undefined;
          },
        } satisfies AuthService;
      },
    }),
    createServiceFactory({
      // Wraps the isomorphic @keystone/rights evaluator. (Edge-loading for
      // relationship policies lands with the directory lift; the seam is stable.)
      service: coreServices.accessControl,
      factory: () =>
        ({
          canPerform: (policyDef, targetData, principal, edges) =>
            evaluate(policyDef, {
              principal,
              target: targetData,
              // Conditional spread, not `{ edges }`: (1) under exactOptionalPropertyTypes
              // an unconditional `{ edges }` (edges may be undefined) is a TYPE error —
              // EvalContext.edges is `?: ReadonlyArray<Edge>`, not `| undefined`; and
              // (2) it preserves the undefined-vs-empty distinction the evaluator relies
              // on — omitted → edge(...) is undecidable (fail-closed); `[]` → decided no.
              ...(edges !== undefined ? { edges } : {}),
            }),
        }) satisfies AccessControlService,
    }),
    createServiceFactory({
      // Append-only audit log in a shared table. plugin2 wrote one row per mutation.
      service: coreServices.auditor,
      deps: { database: coreServices.database, logger: coreServices.logger },
      async factory({ database, logger }) {
        const db = await (database as DatabaseService).getClient();
        db.run(
          sql`CREATE TABLE IF NOT EXISTS audit_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            channel TEXT NOT NULL, action TEXT NOT NULL,
            principal_id TEXT NOT NULL, target_id TEXT, payload TEXT,
            at TEXT NOT NULL
          )`,
        );
        // The byTargets lookup path (the timeline read) — indexed, not scan+filter.
        db.run(sql`CREATE INDEX IF NOT EXISTS idx_audit_log_channel_target ON audit_log (channel, target_id, id)`);
        const log = logger as LoggerService;
        interface AuditRow {
          id: number;
          channel: string;
          action: string;
          principal_id: string;
          target_id: string | null;
          payload: string | null;
          at: string;
        }
        const toEvent = (r: AuditRow): StoredAuditEvent => ({
          id: r.id,
          channel: r.channel,
          action: r.action,
          principalId: r.principal_id,
          at: r.at,
          ...(r.target_id !== null ? { targetId: r.target_id } : {}),
          ...(r.payload !== null ? { payload: JSON.parse(r.payload) as Record<string, unknown> } : {}),
        });
        return {
          emit(e: AuditEvent) {
            db.run(
              sql`INSERT INTO audit_log (channel, action, principal_id, target_id, payload, at)
                  VALUES (${e.channel}, ${e.action}, ${e.principalId},
                          ${e.targetId ?? null}, ${e.payload ? JSON.stringify(e.payload) : null},
                          ${new Date().toISOString()})`,
            );
            log.debug(`audit ${e.channel}.${e.action}`, { principalId: e.principalId });
          },
          recent(channel: string, limit = 20): ReadonlyArray<StoredAuditEvent> {
            const rows = db.all<AuditRow>(
              sql`SELECT * FROM audit_log WHERE channel = ${channel} ORDER BY id DESC LIMIT ${limit}`,
            );
            return rows.map(toEvent);
          },
          byTargets(channel: string, targetIds: ReadonlyArray<string>, limit = 1000): ReadonlyArray<StoredAuditEvent> {
            if (targetIds.length === 0) return [];
            const idList = sql.join(targetIds.map((t) => sql`${t}`), sql`, `);
            // Newest-first under LIMIT (truncation drops the OLDEST rows — a
            // timeline must never lose its newest events), then reversed so the
            // contract stays oldest-first.
            const rows = db.all<AuditRow>(
              sql`SELECT * FROM audit_log WHERE channel = ${channel} AND target_id IN (${idList}) ORDER BY id DESC LIMIT ${limit}`,
            );
            return rows.reverse().map(toEvent);
          },
        } satisfies AuditorService;
      },
    }),
    createServiceFactory({
      // Deadlines (compliance clocks) as data over the shared DB — the table IS
      // the queue: restart-safe, inspectable, swept by the deadline-sweeper
      // plugin. Plugins arm/satisfy inside their own transactions (same
      // connection, same atomicity as the auditor).
      service: coreServices.deadlines,
      deps: { database: coreServices.database, logger: coreServices.logger },
      async factory({ database, logger }) {
        const db = await (database as DatabaseService).getClient();
        const log = logger as LoggerService;
        db.run(
          sql`CREATE TABLE IF NOT EXISTS deadlines (
            target_id TEXT NOT NULL,
            clock_id TEXT NOT NULL,
            channel TEXT NOT NULL,
            due_at TEXT NOT NULL,
            topic TEXT,
            notice TEXT NOT NULL,
            armed_at TEXT NOT NULL,
            satisfied_at TEXT,
            fired_at TEXT,
            PRIMARY KEY (target_id, clock_id)
          )`,
        );
        db.run(sql`CREATE INDEX IF NOT EXISTS idx_deadlines_due ON deadlines (due_at) WHERE satisfied_at IS NULL AND fired_at IS NULL`);
        interface DeadlineRow {
          target_id: string;
          clock_id: string;
          channel: string;
          due_at: string;
          topic: string | null;
          notice: string;
          armed_at: string;
          satisfied_at: string | null;
          fired_at: string | null;
        }
        // One corrupt notice row must not poison reads for every other clock
        // (listDue feeds the sweeper — an eager parse throw would starve the
        // whole queue behind the bad row, every tick).
        const toDeadline = (r: DeadlineRow): StoredDeadline | undefined => {
          let notice: DeadlineNotice;
          try {
            notice = JSON.parse(r.notice) as DeadlineNotice;
          } catch {
            log.warn(`deadline (${r.target_id}, ${r.clock_id}) has a corrupt notice — skipped`);
            return undefined;
          }
          return {
            targetId: r.target_id,
            clockId: r.clock_id,
            channel: r.channel,
            dueAt: r.due_at,
            notice,
            armedAt: r.armed_at,
            satisfiedAt: r.satisfied_at,
            firedAt: r.fired_at,
            ...(r.topic !== null ? { topic: r.topic } : {}),
          };
        };
        const toDeadlines = (rows: DeadlineRow[]): StoredDeadline[] =>
          rows.map(toDeadline).filter((d): d is StoredDeadline => d !== undefined);
        return {
          arm(spec: DeadlineSpec) {
            // Insert, or RE-ARM while still pending (a satisfied/fired clock is
            // history — it never mutates; a new cycle is a new clockId).
            db.run(
              sql`INSERT INTO deadlines (target_id, clock_id, channel, due_at, topic, notice, armed_at)
                  VALUES (${spec.targetId}, ${spec.clockId}, ${spec.channel}, ${spec.dueAt},
                          ${spec.topic ?? null}, ${JSON.stringify(spec.notice)}, ${new Date().toISOString()})
                  ON CONFLICT(target_id, clock_id) DO UPDATE SET
                    channel = excluded.channel, due_at = excluded.due_at,
                    topic = excluded.topic, notice = excluded.notice, armed_at = excluded.armed_at
                  WHERE deadlines.satisfied_at IS NULL AND deadlines.fired_at IS NULL`,
            );
          },
          satisfy(targetId: string, clockId: string, at?: string) {
            db.run(
              sql`UPDATE deadlines SET satisfied_at = ${at ?? new Date().toISOString()}
                  WHERE target_id = ${targetId} AND clock_id = ${clockId}
                    AND satisfied_at IS NULL AND fired_at IS NULL`,
            );
          },
          listForTargets(targetIds: ReadonlyArray<string>): ReadonlyArray<StoredDeadline> {
            if (targetIds.length === 0) return [];
            const idList = sql.join(targetIds.map((t) => sql`${t}`), sql`, `);
            return toDeadlines(
              db.all<DeadlineRow>(sql`SELECT * FROM deadlines WHERE target_id IN (${idList}) ORDER BY due_at ASC`),
            );
          },
          listDue(now: string, limit = 100): ReadonlyArray<StoredDeadline> {
            return toDeadlines(
              db.all<DeadlineRow>(
                sql`SELECT * FROM deadlines
                    WHERE due_at <= ${now} AND satisfied_at IS NULL AND fired_at IS NULL
                    ORDER BY due_at ASC LIMIT ${limit}`,
              ),
            );
          },
          markFired(targetId: string, clockId: string, at: string): boolean {
            const res = db.run(
              sql`UPDATE deadlines SET fired_at = ${at}
                  WHERE target_id = ${targetId} AND clock_id = ${clockId}
                    AND satisfied_at IS NULL AND fired_at IS NULL`,
            ) as unknown as { changes?: number };
            return (res.changes ?? 0) > 0;
          },
        } satisfies DeadlinesService;
      },
    }),
  ];
}
