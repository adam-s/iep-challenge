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
  type PredicateDef,
} from "@plugin/core";
import { getTableColumns, inArray, type SQL, type Table } from "drizzle-orm";
import {
  evaluatePolicy,
  policyReadsEdges,
  subjectsForPolicy,
} from "./evaluator.js";
import type { AccessControlRegistry, ProjectionCompiled } from "./registry.js";
import type { TableRegistry } from "../tableRegistry.js";

interface DbLike {
  select(): {
    from(table: Table): {
      all():
        | readonly Record<string, unknown>[]
        | Promise<readonly Record<string, unknown>[]>;
      where(condition: SQL): {
        all():
          | readonly Record<string, unknown>[]
          | Promise<readonly Record<string, unknown>[]>;
      };
    };
  };
}

export interface AccessControlApiImplOptions {
  readonly registry: AccessControlRegistry;
  readonly tableRegistry: TableRegistry;
   
  readonly db?: DbLike;
}

const EMPTY_EDGES: readonly AccessEdge[] = Object.freeze([]);

export interface EdgeLoadFilter {
  readonly subjects?: readonly string[];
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

      
      
      return {
        ok: false,
        reason: `no policy declared for "${action}"`,
        policyId: action,
      };
    }
    const edges = await this.#loadEdgesForPolicy(policy.requires, {
      principal,
      target,
    });
    return evaluatePolicy(policy, { principal, target, edges });
  }

  async canRead(
    policyId: string,
    target: Readonly<Record<string, unknown>>,
    principal: AccessPrincipal,
  ): Promise<CanResult> {
    const policy = this.#registry.policy(policyId);
    if (policy === undefined) {
      return {
        ok: false,
        reason: `no read policy declared for "${policyId}"`,
        policyId,
      };
    }
    const edges = await this.#loadEdgesForPolicy(policy.requires, {
      principal,
      target,
    });
    return evaluatePolicy(policy, { principal, target, edges });
  }

  async filterReadable<T>(
    policyId: string,
    items: readonly T[],
    principal: AccessPrincipal,
    resolveTarget: (item: T) => Readonly<Record<string, unknown>>,
  ): Promise<readonly T[]> {
    if (items.length === 0) return items;
    const policy = this.#registry.policy(policyId);
    if (policy === undefined) {

      return [];
    }

    

    
    
    const sampleTarget =
      items.length > 0 ? resolveTarget(items[0]!) : {};
    const edges = await this.#loadEdgesForPolicy(policy.requires, {
      principal,
      target: sampleTarget,
    });
    const out: T[] = [];
    for (const item of items) {
      const target = resolveTarget(item);
      const decision = evaluatePolicy(policy, { principal, target, edges });
      if (decision.ok) out.push(item);
    }
    return out;
  }

  async filterReadableForPrincipals<T>(
    policyId: string,
    items: readonly T[],
    principals: readonly AccessPrincipal[],
    resolveTarget: (item: T) => Readonly<Record<string, unknown>>,
  ): Promise<ReadonlyMap<string, readonly T[]>> {
    const result = new Map<string, readonly T[]>();
    const policy = this.#registry.policy(policyId);
    if (policy === undefined || items.length === 0) {
      for (const p of principals) result.set(p.personId, []);
      return result;
    }
    // Load ALL active edges ONCE (unscoped), then evaluate every
    // (principal, item) pair in memory. The per-principal filterReadable
    // path scopes the edge load to each principal's subject — N edge-loads
    // for N principals; here it is a single load shared across all.
    const edges = policyReadsEdges(policy.requires)
      ? await this.loadActiveEdges()
      : EMPTY_EDGES;
    for (const principal of principals) {
      const out: T[] = [];
      for (const item of items) {
        const target = resolveTarget(item);
        if (evaluatePolicy(policy, { principal, target, edges }).ok) {
          out.push(item);
        }
      }
      result.set(principal.personId, out);
    }
    return result;
  }

  async #loadEdgesForPolicy(
    expr: import("@plugin/core").PolicyExpression,
    ctx: {
      readonly principal: AccessPrincipal;
      readonly target: Readonly<Record<string, unknown>>;
    },
  ): Promise<readonly AccessEdge[]> {
    if (!policyReadsEdges(expr)) return EMPTY_EDGES;
    const subjects = subjectsForPolicy(expr, ctx);
    if (subjects !== null && subjects.length > 0) {
      return this.loadActiveEdges({ subjects });
    }
    return this.loadActiveEdges();
  }

  async loadActiveEdges(
    filter?: EdgeLoadFilter,
  ): Promise<readonly AccessEdge[]> {
    if (this.#db === undefined) return [];
    const out: AccessEdge[] = [];
    const asOf = Date.now();
    for (const proj of this.#registry.projections()) {
      const rows = await this.#runProjection(proj, filter);
      for (const row of rows) {
        if (isActive(row, asOf)) out.push(row);
      }
    }
    return out;
  }

  async #runProjection(
    proj: ProjectionCompiled,
    filter: EdgeLoadFilter | undefined,
  ): Promise<readonly AccessEdge[]> {
    if (this.#db === undefined) return [];
    const entry = this.#tableRegistry.get(proj.tableSqlName);
    if (entry === undefined) return [];
    const columns = getTableColumns(entry.table as Table);

    
    
    const hasOwn = (name: string): boolean =>
      Object.prototype.hasOwnProperty.call(columns, name);
    if (!hasOwn(proj.subjectColumn) || !hasOwn(proj.objectColumn)) {
      
      return [];
    }

    

    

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

    
    if (proj.predicateColumn !== null && !hasOwn(proj.predicateColumn)) {
      return [];
    }

    const staticPredicate =
      proj.predicate !== null
        ? this.#registry.predicate(proj.predicate)
        : undefined;
    if (proj.predicate !== null && staticPredicate === undefined) return [];

    
    
    const resolveForRow = (
      row: Readonly<Record<string, unknown>>,
    ): { readonly id: string; readonly def: PredicateDef } | undefined => {
      if (proj.predicate !== null && staticPredicate !== undefined) {
        return { id: proj.predicate, def: staticPredicate };
      }
      if (proj.predicateColumn === null) return undefined;
      const rowPredicate = row[proj.predicateColumn];
      if (typeof rowPredicate !== "string") return undefined;
      const def = this.#registry.predicate(rowPredicate);
      if (def === undefined) return undefined;
      return { id: rowPredicate, def };
    };

    

    

    

    const baseQuery = this.#db.select().from(entry.table as Table);
    let rowsPromise:
      | readonly Record<string, unknown>[]
      | Promise<readonly Record<string, unknown>[]>;
    if (filter?.subjects !== undefined && filter.subjects.length > 0) {
      const subjectCol = (columns as Record<string, unknown>)[
        proj.subjectColumn
      ];
      rowsPromise = baseQuery
        .where(inArray(subjectCol as never, [...filter.subjects]))
        .all();
    } else {
      rowsPromise = baseQuery.all();
    }
    const rows = await Promise.resolve(rowsPromise);
    const edges: AccessEdge[] = [];
    for (const row of rows as readonly Record<string, unknown>[]) {
      const subject = row[proj.subjectColumn];
      const object = row[proj.objectColumn];
      if (typeof subject !== "string" || typeof object !== "string") continue;
      const resolved = resolveForRow(row);
      if (resolved === undefined) continue;
      edges.push({
        predicate: resolved.id,
        subjectKind: resolved.def.subjectKind,
        subjectId: subject,
        objectKind: resolved.def.objectKind,
        objectId: object,
        ...(proj.validityStartColumn !== undefined
          ? { startAt: pickString(row, proj.validityStartColumn) }
          : {}),
        ...(proj.validityEndColumn !== undefined
          ? { endAt: pickString(row, proj.validityEndColumn) }
          : {}),
      });
    }
    return edges;
  }
}

function pickString(
  row: Readonly<Record<string, unknown>>,
  column: string,
): string | null {
  const value = row[column];
  if (typeof value === "string") return value;
  return null;
}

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
