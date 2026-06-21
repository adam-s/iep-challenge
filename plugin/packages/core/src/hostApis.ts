/**
 * Canonical host-service ApiRefs (D-0039 §7).
 *
 * These are the host-bound services every plugin needs but no
 * plugin implements. The interfaces live here in `@plugin/core` so
 * plugins import the ref + interface from one place; the host
 * binds the implementation per request (request-scoped refs) or at
 * activation (singleton refs). Plugin code never reads cookies,
 * persona state, or other host-shaped data directly — it goes
 * through these refs.
 *
 * Adding a new canonical ref:
 *
 * 1. Declare the `<Name>Api` interface here.
 * 2. Declare `<name>ApiRef = createApiRef<<Name>Api>({ id })` here.
 * 3. Document the scope (singleton vs request) and the binder
 *    (which host file is responsible for `apiRegistry.register`).
 * 4. Export from `index.ts`.
 *
 * Plugin authors then consume via the four accessors (D-0039 §3):
 *
 *   await getServerApi(identityApiRef)        // server component
 *   useApi(identityApiRef)                     // client component
 *   ctx.api.get(identityApiRef)                // server action handler
 *   host.apiRegistry.get(identityApiRef)       // boot / tests
 */
import { createApiRef } from "./apiRef.js";

// ── Identity ────────────────────────────────────────────────────

/**
 * The known persona kinds. Mirrors `@plugin/service-auth`'s
 * `PersonaKind` so the two types are structurally compatible.
 * Declared here so `@plugin/core` is the canonical owner of the
 * Persona contract; the auth service implements against this shape.
 */
export type PersonaKind =
  | "case_manager"
  | "special_ed_teacher"
  | "gen_ed_teacher"
  | "related_service_provider"
  | "family"
  | "student"
  | "administrator"
  | "evaluator"
  | "auditor";

/**
 * A persona (today: a dev-mode persona switched via cookie; in
 * production: an authenticated user identity). The canonical shape
 * every plugin reads from `IdentityApi.getActivePersona()`.
 */
export interface Persona {
  readonly id: string;
  readonly kind: PersonaKind;
  readonly displayName: string;
}

export interface IdentityApi {
  /**
   * The persona that owns the current request. Returns `undefined`
   * when no persona has been resolved (anonymous routes, dev with
   * no cookie set).
   */
  getActivePersona(): Promise<Persona | undefined>;
  /**
   * Every persona available to switch into. In dev this is the
   * full directory; in production it's the persona resolved from
   * the auth token.
   */
  listAvailablePersonas(): Promise<readonly Persona[]>;
}

export const identityApiRef = createApiRef<IdentityApi>({
  id: "core.identity",
});

// ── Request context ──────────────────────────────────────────────

/**
 * Request-scoped accessors for the things plugin pages used to
 * read via `next/headers` and `next/navigation`. Routing through
 * this ref keeps plugin source Next-agnostic — the host binds the
 * Next implementation; future hosts (Vite, Bun) bind their own.
 */
export interface RequestContextApi {
  readonly pathname: string;
  readonly searchParams: URLSearchParams;
  /** Read a request cookie by name. Returns `undefined` when missing. */
  cookie(name: string): string | undefined;
  /** Read a request header by name. Returns `undefined` when missing. */
  header(name: string): string | undefined;
}

export const requestContextApiRef = createApiRef<RequestContextApi>({
  id: "core.requestContext",
});

// ── Logger ───────────────────────────────────────────────────────

/**
 * Structured logger. Singleton-scoped; the host registers one
 * implementation per process.
 */
export interface LoggerApi {
  info(message: string, fields?: Readonly<Record<string, unknown>>): void;
  warn(message: string, fields?: Readonly<Record<string, unknown>>): void;
  error(message: string, fields?: Readonly<Record<string, unknown>>): void;
  debug?(message: string, fields?: Readonly<Record<string, unknown>>): void;
}

export const loggerApiRef = createApiRef<LoggerApi>({
  id: "core.logger",
});
