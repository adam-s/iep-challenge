/**
 * `AccessControlApiImpl` — the runtime impl behind `accessControlApiRef`.
 *
 * Holds the frozen `AccessControlRegistry` + the host's TableRegistry +
 * the Drizzle db client. Evaluates `canPerform` by looking up the
 * action's policy and running the pure evaluator against the
 * union of projection-derived edges (H.1 has no stored-edges table).
 *
 * H.1 loads every projection at canPerform-time. Projection-result
 * caching (per request / TTL) is a known follow-on (Tranche H.4).
 */
import {
  type AccessControlApi,
  type AccessEdge,
  type AccessPrincipal,
  type CanResult,
} from "@plugin/core";
import { getTableColumns, type Table } from "drizzle-orm";
import { evaluatePolicy } from "./evaluator.js";
import type { AccessControlRegistry, ProjectionCompiled } from "./registry.js";
import type { TableRegistry } from "../tableRegistry.js";

/**
 * Narrow surface — `db.select().from(table).all()` returns rows.
 * The codebase uses better-sqlite3 (sync) today; the Promise.resolve
 * around `all()` in `#runProjection` keeps the path future-proof for
 * an async driver swap (D-0042 is reversible).
 */
interface DbLike {
  select(): {
    from(table: Table): {
      all():
        | readonly Record<string, unknown>[]
        | Promise<readonly Record<string, unknown>[]>;
    };
  };
}

export interface AccessControlApiImplOptions {
  readonly registry: AccessControlRegistry;
  readonly tableRegistry: TableRegistry;
  /**
   * Drizzle client used to run projection queries. Optional — when
   * omitted (tests with no projections, host-without-db scenarios),
   * `loadActiveEdges` returns an empty list and edge-form policies
   * fail until edges arrive via stored rows (future tranche).
   */
  readonly db?: DbLike;
}

export class AccessControlApiImpl implements AccessControlApi {
  readonly #registry: AccessControlRegistry;
  readonly #tableRegistry: TableRegistry;
  readonly #db: DbLike | undefined;

  constructor(options: AccessControlApiImplOptions) {
    this.#registry = options.registry;
    this.#tableRegistry = options.tableRegistry;
    this.#db = options.db;
  }

  async canPerform(
    action: string,
    target: Readonly<Record<string, unknown>>,
    principal: AccessPrincipal,
  ): Promise<CanResult> {
    const policy = this.#registry.policy(action);
    if (policy === undefined) {
      // The boot validator guarantees coverage for every registered
      // action. A missing policy at runtime is a framework bug or a
      // hand-rolled call against an action that wasn't registered;
      // fail closed.
      return {
        ok: false,
        reason: `no policy declared for "${action}"`,
        policyId: action,
      };
    }
    const edges = await this.loadActiveEdges();
    return evaluatePolicy(policy, { principal, target, edges });
  }

  /**
   * Materialize the set of access edges active at the instant of
   * this call.
   *
   * Captures `asOf = Date.now()` ONCE and reuses it for every edge
   * the loop produces — so every edge in the returned set is judged
   * against the same instant. This matters under concurrent calls:
   * a long-running canPerform that includes I/O between
   * loadActiveEdges and the policy evaluation won't see an edge that
   * expired mid-loop in some rows but not others. One instant in →
   * one consistent view out.
   *
   * Returns `[]` when no db client is wired (tests that don't
   * exercise edges, host-without-db scenarios). Loads every
   * projection on every call — projection-result caching is a known
   * H.4 follow-on. Role-only policies that don't read edges still
   * pay this cost; an early-exit when the policy is role-only is
   * also H.4 work.
   */
  async loadActiveEdges(): Promise<readonly AccessEdge[]> {
    if (this.#db === undefined) return [];
    const out: AccessEdge[] = [];
    const asOf = Date.now();
    for (const proj of this.#registry.projections()) {
      const rows = await this.#runProjection(proj);
      for (const row of rows) {
        if (isActive(row, asOf)) out.push(row);
      }
    }
    return out;
  }

  async #runProjection(
    proj: ProjectionCompiled,
  ): Promise<readonly AccessEdge[]> {
    if (this.#db === undefined) return [];
    const entry = this.#tableRegistry.get(proj.tableSqlName);
    if (entry === undefined) return [];
    const columns = getTableColumns(entry.table as Table);
    // hasOwnProperty: `columns["__proto__"]` resolves to
    // Object.prototype via inheritance, so an `=== undefined`
    // check would silently let through. Boot validator does the
    // same check at config time; this is the runtime belt.
    const hasOwn = (name: string): boolean =>
      Object.prototype.hasOwnProperty.call(columns, name);
    if (!hasOwn(proj.subjectColumn) || !hasOwn(proj.objectColumn)) {
      // Boot validator should have caught this; fail safe at runtime.
      return [];
    }
    // External review P3: validityStart/End columns also need
    // the runtime belt. If a manifest is constructed past the
    // boot validator (test harness, manual createHost) and
    // declares a missing temporal column, the rows would read
    // `row["missing"]` → undefined → pickString returns null →
    // isActive() treats the edge as unbounded. That makes
    // every expired/future edge silently authorize at runtime.
    // Fail closed instead.
    if (
      proj.validityStartColumn !== undefined &&
      !hasOwn(proj.validityStartColumn)
    ) {
      return [];
    }
    if (
      proj.validityEndColumn !== undefined &&
      !hasOwn(proj.validityEndColumn)
    ) {
      return [];
    }
    const predicate = this.#registry.predicate(proj.predicate);
    if (predicate === undefined) return [];
    // Read the whole table. The set is bounded by the projection's
    // source table; caching + filtered SELECTs are H.4 work. Drizzle's
    // typed query builder is intentionally untyped here because the
    // projection is data-driven (column names from config).
    const rows = await Promise.resolve(
      this.#db.select().from(entry.table as Table).all(),
    );
    const edges: AccessEdge[] = [];
    for (const row of rows as readonly Record<string, unknown>[]) {
      const subject = row[proj.subjectColumn];
      const object = row[proj.objectColumn];
      if (typeof subject !== "string" || typeof object !== "string") continue;
      const edge: AccessEdge = {
        predicate: proj.predicate,
        subjectKind: predicate.subjectKind,
        subjectId: subject,
        objectKind: predicate.objectKind,
        objectId: object,
        ...(proj.validityStartColumn !== undefined
          ? { startAt: pickString(row, proj.validityStartColumn) }
          : {}),
        ...(proj.validityEndColumn !== undefined
          ? { endAt: pickString(row, proj.validityEndColumn) }
          : {}),
      };
      edges.push(edge);
    }
    return edges;
  }
}

/**
 * Read `column` from `row` and return it iff it's a string; null
 * otherwise. Used for temporal columns (startAt / endAt) which are
 * persisted as ISO 8601 strings in SQLite text columns. A non-
 * string value (number, null, undefined, the boundary missing-
 * column case via Object.prototype) maps to null, which `isActive`
 * treats as "no bound on that side."
 *
 * Treating non-string-as-null is the LIBERAL miss path —
 * `isActive` then runs with one bound less, leaning toward
 * "active." The runtime belt in #runProjection refuses entirely
 * when the configured temporal column doesn't exist on the table
 * (the strict miss path), so pickString never sees a missing-
 * column case in well-validated manifests.
 */
function pickString(
  row: Readonly<Record<string, unknown>>,
  column: string,
): string | null {
  const value = row[column];
  if (typeof value === "string") return value;
  return null;
}

/**
 * Temporal validity (P2 #4 from the H.1 red-team review).
 *
 * Semantics: half-open interval `[startAt, endAt)`. An edge is
 * active at instant `asOf` iff `startAt <= asOf < endAt`. Both
 * bounds are optional (null / undefined = unbounded on that side);
 * an edge with NO bounds is always active. An unparseable ISO
 * string on either bound fails closed — better than silently
 * allowing.
 *
 * Why half-open: edges are time-bounded grants whose `endAt`
 * commonly equals the next `startAt` of a successor grant (a
 * role change at instant T, where the prior role's endAt and the
 * new role's startAt are both T). Half-open semantics let
 * exactly one grant authorize at any instant — neither both nor
 * neither.
 *
 * Boundary contract (pinned by api.test.ts):
 *   - startAt === asOf       → active   (lower-inclusive)
 *   - endAt   === asOf       → inactive (upper-exclusive)
 *   - startAt === endAt      → inactive (zero-duration window)
 *   - both null / undefined  → active
 *
 * Pure function; no I/O. Lives next to `loadActiveEdges` so the
 * filter is colocated with the surface that produces edges.
 */
function isActive(edge: AccessEdge, asOf: number): boolean {
  if (edge.startAt !== undefined && edge.startAt !== null) {
    const start = Date.parse(edge.startAt);
    if (Number.isNaN(start)) return false;
    if (start > asOf) return false;
  }
  if (edge.endAt !== undefined && edge.endAt !== null) {
    const end = Date.parse(edge.endAt);
    if (Number.isNaN(end)) return false;
    if (end <= asOf) return false;
  }
  return true;
}
