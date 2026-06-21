/**
 * The well-known core services every backend provides, and their
 * contracts. Mirrors Backstage's `coreServices`. Implementations live in
 * `@keystone/backend-defaults`; plugins depend only on these refs.
 *
 * Scope split:
 *   root   — config, logger, lifecycle (one per backend)
 *   plugin — logger, lifecycle, database, httpRouter, pluginMetadata
 *            (one per plugin; the plugin-scoped logger/lifecycle are
 *            namespaced to the plugin)
 */
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { Hono } from "hono";
import type { Config } from "@keystone/config";
import type { ProvenanceMap } from "@keystone/config-schema";
import type { Decision, Edge, Policy, Principal } from "@keystone/rights";
import { createServiceRef, type ServiceRef } from "./services.js";

/** The root config reader — the shared @keystone/config Config view (raw infra config: port, db path, …). */
export type RootConfigService = Config;

/**
 * The plugin-scoped, schema-resolved config view: the plugin's own section
 * (`config.getString("…")`), already validated, defaulted, layer-merged, and
 * floor-enforced. A plugin sees ONLY its own section. Backed by the boot-time
 * resolution of every plugin's contributed `config` schema.
 */
export type ConfigService = Config;

/**
 * The whole-backend config resolution, computed once at boot from every
 * plugin's contributed schema + the layered config Source:
 *   - `sections`: pluginId → resolved section value (defaults/floors applied),
 *   - `provenance`: leaf path → which layer wrote it (for the inspect tool),
 *   - `frontend`: the visibility-projected subset safe to ship to the SPA.
 */
export interface RootConfigResolutionService {
  readonly sections: Readonly<Record<string, unknown>>;
  readonly provenance: ProvenanceMap;
  readonly frontend: Readonly<Record<string, unknown>>;
}

export interface LoggerService {
  error(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
  child(meta: Record<string, unknown>): LoggerService;
}

export interface LifecycleService {
  /** Run before the backend reports ready. */
  addStartupHook(fn: () => void | Promise<void>): void;
  /** Run during graceful shutdown, in reverse registration order. */
  addShutdownHook(fn: () => void | Promise<void>): void;
}

export interface RootLifecycleService extends LifecycleService {}

/** The Drizzle client handed to plugins — our hybrid persistence seam. */
export type DrizzleClient = BetterSQLite3Database<Record<string, never>>;

export interface DatabaseService {
  /**
   * A Drizzle client over the backend's SQLite database. NOTE: today this is a
   * single SHARED database/connection across all plugins — there is no
   * per-plugin schema isolation yet. Namespace your tables by plugin
   * (`<pluginId>_<table>`) to avoid collisions. (Per-plugin logical databases
   * are a planned enhancement behind this same contract.)
   */
  getClient(): Promise<DrizzleClient>;
}

export interface HttpRouterService {
  /**
   * Mount a Hono sub-app under the plugin's path prefix (`/api/<pluginId>`).
   * A plugin builds `new Hono()`, registers its routes (relative paths), and
   * passes it here. We are Hono-centric — the contract speaks Hono directly.
   */
  use(router: Hono): void;
}

export interface PluginMetadataService {
  getId(): string;
}

/** Minimal header bag the auth service reads (a Hono request's headers satisfy this). */
export interface HeaderBag {
  get(name: string): string | null | undefined;
}

/** Resolves the request's principal. Dev: a persona header; prod: a real session (later). */
export interface AuthService {
  principalFromHeaders(headers: HeaderBag): Principal | undefined;
}

/** Enforces / evaluates a policy for a principal + target. Wraps the isomorphic @keystone/rights evaluator. */
export interface AccessControlService {
  /**
   * Evaluate `policy` for `principal` against `target`. `edges` are the
   * relationship edges relevant to this decision (typically loaded from the
   * directory for `principal`); pass them whenever the policy may contain an
   * `edge(...)` clause. Omitting them on an edge-gated policy is fail-closed:
   * the edge resolves to `unknown` → deny (never a silent grant).
   */
  canPerform(
    policy: Policy,
    target: Readonly<Record<string, unknown>>,
    principal: Principal,
    edges?: ReadonlyArray<Edge>,
  ): Decision;
}

export interface AuditEvent {
  readonly channel: string;
  readonly action: string;
  readonly principalId: string;
  readonly targetId?: string;
  readonly payload?: Readonly<Record<string, unknown>>;
}
export interface StoredAuditEvent extends AuditEvent {
  readonly id: number;
  readonly at: string;
}
/** Append-only audit log. plugin2's auditor wrote a row per mutation; same here. */
export interface AuditorService {
  emit(event: AuditEvent): void;
  recent(channel: string, limit?: number): ReadonlyArray<StoredAuditEvent>;
  /**
   * The channel's rows for a SET of targets, oldest-first — the timeline read
   * ("this matter's workflow history"). Indexed lookup, not recent-N-and-filter:
   * a busy channel must not truncate another matter's history out of the window.
   */
  byTargets(channel: string, targetIds: ReadonlyArray<string>, limit?: number): ReadonlyArray<StoredAuditEvent>;
}

// ── deadlines (compliance clocks) ─────────────────────────────────────────────
/**
 * The lapse sentence a plugin AUTHORS AT ARM TIME — plain language, rendered on
 * family surfaces verbatim when the clock fires (same emit-time philosophy as
 * the timeline envelope: history stays self-describing). Structurally identical
 * to messages' TimelineEnvelope; declared here because the foundation cannot
 * import a plugin's -common.
 */
export interface DeadlineNotice {
  readonly title: string;
  /** `| undefined` so a zod-inferred envelope (exactOptionalPropertyTypes) assigns cleanly. */
  readonly detail?: string | undefined;
  readonly visibility: "family" | "staff";
}
/** A compliance clock: "this must happen by dueAt, or the lapse is flagged." */
export interface DeadlineSpec {
  /** What the clock runs on (a workflow/document id — the audit targetId). */
  readonly targetId: string;
  /** Which clock on that target (e.g. "response") — one row per (target, clock). */
  readonly clockId: string;
  /** The audit channel the lapse fires on (the owning plugin's channel). */
  readonly channel: string;
  /** ISO instant the clock lapses. */
  readonly dueAt: string;
  /** Realtime topic published after a fire (open views refetch live). */
  readonly topic?: string;
  readonly notice: DeadlineNotice;
}
export interface StoredDeadline extends DeadlineSpec {
  readonly armedAt: string;
  readonly satisfiedAt: string | null;
  readonly firedAt: string | null;
}
/**
 * Deadlines as DATA over the shared DB (the table is the queue — restart-safe,
 * inspectable). Plugins ARM a clock inside the same transaction as the
 * transition that starts it and SATISFY it with the transition that stops it;
 * the backend's sweeper fires due+pending rows (audit row with the armed
 * notice + realtime signal). arm() re-arms only while PENDING — a satisfied or
 * fired clock is history and never mutates (append a new clockId for a new
 * cycle). All reads are batched; no per-row fan-out.
 */
export interface DeadlinesService {
  arm(spec: DeadlineSpec): void;
  satisfy(targetId: string, clockId: string, at?: string): void;
  listForTargets(targetIds: ReadonlyArray<string>): ReadonlyArray<StoredDeadline>;
  /** Due, unsatisfied, unfired rows as of `now` — the sweeper's read. */
  listDue(now: string, limit?: number): ReadonlyArray<StoredDeadline>;
  /** Stamp firedAt if still pending; false if already satisfied/fired (idempotence). */
  markFired(targetId: string, clockId: string, at: string): boolean;
}

/**
 * The realtime event bus (root scope — one per backend). A plugin `publish`es a
 * lightweight "changed" signal on a namespaced topic (`<pluginId>/<event>`)
 * after a mutation commits; the SSE endpoint (`GET /api/events?topics=…`)
 * streams those to subscribed SPA clients, which invalidate the matching React
 * Query key and refetch (the authorized read re-runs — no sensitive data rides
 * the channel). This is what makes one persona's change reach another's open
 * view. In-process today; the contract is the seam (Redis/NATS fan-out later).
 */
export interface EventsService {
  publish(topic: string, data?: unknown): void;
  subscribe(topic: string, listener: (data: unknown) => void): () => void;
}

export const coreServices = {
  rootConfig: createServiceRef<RootConfigService, "root">({
    id: "core.rootConfig",
    scope: "root",
  }),
  rootConfigResolution: createServiceRef<RootConfigResolutionService, "root">({
    id: "core.rootConfigResolution",
    scope: "root",
  }),
  config: createServiceRef<ConfigService>({ id: "core.config" }),
  rootLogger: createServiceRef<LoggerService, "root">({
    id: "core.rootLogger",
    scope: "root",
  }),
  rootLifecycle: createServiceRef<RootLifecycleService, "root">({
    id: "core.rootLifecycle",
    scope: "root",
  }),
  logger: createServiceRef<LoggerService>({ id: "core.logger" }),
  lifecycle: createServiceRef<LifecycleService>({ id: "core.lifecycle" }),
  database: createServiceRef<DatabaseService>({ id: "core.database" }),
  httpRouter: createServiceRef<HttpRouterService>({ id: "core.httpRouter" }),
  pluginMetadata: createServiceRef<PluginMetadataService>({ id: "core.pluginMetadata" }),
  auth: createServiceRef<AuthService, "root">({ id: "core.auth", scope: "root" }),
  accessControl: createServiceRef<AccessControlService>({ id: "core.accessControl" }),
  auditor: createServiceRef<AuditorService>({ id: "core.auditor" }),
  deadlines: createServiceRef<DeadlinesService>({ id: "core.deadlines" }),
  events: createServiceRef<EventsService, "root">({ id: "core.events", scope: "root" }),
} as const satisfies Record<string, ServiceRef<unknown, "root" | "plugin">>;
