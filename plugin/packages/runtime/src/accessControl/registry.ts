/**
 * AccessControlRegistry — the merged access model assembled from
 * every plugin / module manifest's `contributes.accessControl`.
 *
 * Built once at host construction (BEFORE any `activate()`), frozen,
 * then consumed by:
 *   - the boot-time graph validator (cross-checks references)
 *   - the runtime `canPerform` evaluator (looks up policies +
 *     predicates by id)
 *   - the edge loader (runs compiled projections)
 *
 * No DB rows; pure in-memory data assembled from manifest contributions.
 * H.1 does not introduce a stored-edges table — every edge in the
 * runtime rights graph projects from existing plugin tables.
 */
import {
  type EdgeProjectionDef,
  type NodeKindDef,
  type PersonaKindDef,
  type PolicyDef,
  type PredicateDef,
} from "@plugin/core";
import type { Plugin } from "@plugin/core";

/**
 * Tracks the plugin that contributed each piece of vocabulary so
 * validator error messages can name the offender. Stored alongside
 * the def itself.
 */
interface Contributed<T> {
  readonly contributedBy: string;
  readonly def: T;
}

/**
 * A compiled projection — the SQL name of the source table plus the
 * column names the loader pulls. The actual query construction is
 * deferred to the api impl (`AccessControlApiImpl`) which holds the
 * Drizzle client; the registry just holds the metadata.
 */
export interface ProjectionCompiled {
  readonly predicate: string;
  readonly tableSqlName: string;
  readonly subjectColumn: string;
  readonly objectColumn: string;
  readonly validityStartColumn?: string;
  readonly validityEndColumn?: string;
  readonly contributedBy: string;
}

/**
 * A duplicate-id event — the registry keeps the FIRST contributor
 * and records every subsequent claim so the validator can surface
 * order-dependent overrides as boot violations.
 */
export interface DuplicateContribution {
  readonly kind: "personaKind" | "nodeKind" | "predicate" | "policy";
  readonly id: string;
  /** The plugin that owns the first contribution. */
  readonly firstOwner: string;
  /** The plugin whose contribution was rejected. */
  readonly secondOwner: string;
}

/**
 * The frozen access model. All maps are keyed by `id` so the
 * evaluator and validator can do O(1) lookups.
 */
export class AccessControlRegistry {
  readonly #personaKinds: ReadonlyMap<string, Contributed<PersonaKindDef>>;
  readonly #nodeKinds: ReadonlyMap<string, Contributed<NodeKindDef>>;
  readonly #predicates: ReadonlyMap<string, Contributed<PredicateDef>>;
  readonly #policies: ReadonlyMap<string, Contributed<PolicyDef>>;
  readonly #projections: readonly ProjectionCompiled[];
  readonly #duplicates: readonly DuplicateContribution[];

  private constructor(args: {
    personaKinds: ReadonlyMap<string, Contributed<PersonaKindDef>>;
    nodeKinds: ReadonlyMap<string, Contributed<NodeKindDef>>;
    predicates: ReadonlyMap<string, Contributed<PredicateDef>>;
    policies: ReadonlyMap<string, Contributed<PolicyDef>>;
    projections: readonly ProjectionCompiled[];
    duplicates: readonly DuplicateContribution[];
  }) {
    this.#personaKinds = args.personaKinds;
    this.#nodeKinds = args.nodeKinds;
    this.#predicates = args.predicates;
    this.#policies = args.policies;
    this.#projections = args.projections;
    this.#duplicates = args.duplicates;
  }

  /**
   * Build the registry from a frozen list of plugins. The first
   * contributor of each id wins; subsequent claims land in
   * `duplicates()` for the graph validator to surface as boot
   * violations.
   *
   * `fromPlugins` accepts both top-level plugins and modules — the
   * caller (createHost) flattens before passing.
   */
  static fromPlugins(plugins: readonly Plugin[]): AccessControlRegistry {
    const personaKinds = new Map<string, Contributed<PersonaKindDef>>();
    const nodeKinds = new Map<string, Contributed<NodeKindDef>>();
    const predicates = new Map<string, Contributed<PredicateDef>>();
    const policies = new Map<string, Contributed<PolicyDef>>();
    const projections: ProjectionCompiled[] = [];
    const duplicates: DuplicateContribution[] = [];

    for (const plugin of plugins) {
      const ac = plugin.contributes.accessControl;
      if (ac === undefined) continue;
      collect(
        personaKinds,
        plugin.id,
        ac.personaKinds,
        "personaKind",
        duplicates,
      );
      collect(nodeKinds, plugin.id, ac.nodeKinds, "nodeKind", duplicates);
      collect(predicates, plugin.id, ac.predicates, "predicate", duplicates);
      collect(policies, plugin.id, ac.policies, "policy", duplicates);
      for (const proj of ac.edgeProjections ?? []) {
        projections.push(compileProjection(plugin.id, proj));
      }
    }

    return new AccessControlRegistry({
      personaKinds,
      nodeKinds,
      predicates,
      policies,
      projections: Object.freeze(projections),
      duplicates: Object.freeze(duplicates),
    });
  }

  /**
   * Every (kind, id) where a second contribution was rejected. The
   * validator translates these into boot violations.
   */
  duplicates(): readonly DuplicateContribution[] {
    return this.#duplicates;
  }

  /**
   * Static dump of every contribution + its source plugin. Used by
   * the graph validator (which needs to point at the offending
   * plugin in error messages) and by the contribution-graph
   * snapshot test.
   */
  inventory(): {
    readonly personaKinds: ReadonlyArray<readonly [string, string]>;
    readonly nodeKinds: ReadonlyArray<readonly [string, string]>;
    readonly predicates: ReadonlyArray<readonly [string, string]>;
    readonly policies: ReadonlyArray<readonly [string, string]>;
    readonly projections: ReadonlyArray<
      readonly [string, string, string, string]
    >;
  } {
    return {
      personaKinds: [...this.#personaKinds].map(
        ([id, c]) => [id, c.contributedBy] as const,
      ),
      nodeKinds: [...this.#nodeKinds].map(
        ([id, c]) => [id, c.contributedBy] as const,
      ),
      predicates: [...this.#predicates].map(
        ([id, c]) => [id, c.contributedBy] as const,
      ),
      policies: [...this.#policies].map(
        ([id, c]) => [id, c.contributedBy] as const,
      ),
      projections: this.#projections.map(
        (p) =>
          [
            p.predicate,
            p.tableSqlName,
            p.subjectColumn,
            p.objectColumn,
          ] as const,
      ),
    };
  }

  hasPersonaKind(id: string): boolean {
    return this.#personaKinds.has(id);
  }

  hasNodeKind(id: string): boolean {
    return this.#nodeKinds.has(id);
  }

  predicate(id: string): PredicateDef | undefined {
    return this.#predicates.get(id)?.def;
  }

  policy(qualifiedActionName: string): PolicyDef | undefined {
    return this.#policies.get(qualifiedActionName)?.def;
  }

  /** Every contributed policy; useful for graph-coverage checks. */
  policies(): readonly PolicyDef[] {
    return [...this.#policies.values()].map((c) => c.def);
  }

  predicates(): readonly PredicateDef[] {
    return [...this.#predicates.values()].map((c) => c.def);
  }

  projections(): readonly ProjectionCompiled[] {
    return this.#projections;
  }

  /** Validator-friendly: who contributed a given id? */
  contributorOfPersonaKind(id: string): string | undefined {
    return this.#personaKinds.get(id)?.contributedBy;
  }
  contributorOfNodeKind(id: string): string | undefined {
    return this.#nodeKinds.get(id)?.contributedBy;
  }
  contributorOfPredicate(id: string): string | undefined {
    return this.#predicates.get(id)?.contributedBy;
  }
  contributorOfPolicy(id: string): string | undefined {
    return this.#policies.get(id)?.contributedBy;
  }
}

// ----------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------

function collect<T extends { readonly id: string }>(
  out: Map<string, Contributed<T>>,
  pluginId: string,
  items: ReadonlyArray<T> | undefined,
  kind: DuplicateContribution["kind"],
  duplicates: DuplicateContribution[],
): void {
  if (items === undefined) return;
  for (const item of items) {
    const existing = out.get(item.id);
    if (existing === undefined) {
      out.set(item.id, { contributedBy: pluginId, def: item });
      continue;
    }
    if (existing.contributedBy === pluginId) {
      // A single plugin declared the same id twice. The
      // contribution-graph snapshot would silently dedupe;
      // record as a duplicate so the validator catches it too.
      duplicates.push({
        kind,
        id: item.id,
        firstOwner: existing.contributedBy,
        secondOwner: pluginId,
      });
      continue;
    }
    // Cross-plugin duplicate — order-dependent enforcement is a
    // boot violation; the validator translates this into a clear
    // error naming both contributors.
    duplicates.push({
      kind,
      id: item.id,
      firstOwner: existing.contributedBy,
      secondOwner: pluginId,
    });
  }
}

function compileProjection(
  pluginId: string,
  proj: EdgeProjectionDef,
): ProjectionCompiled {
  return {
    predicate: proj.predicate,
    tableSqlName: proj.from,
    subjectColumn: proj.subject,
    objectColumn: proj.object,
    ...(proj.validityStart !== undefined
      ? { validityStartColumn: proj.validityStart }
      : {}),
    ...(proj.validityEnd !== undefined
      ? { validityEndColumn: proj.validityEnd }
      : {}),
    contributedBy: pluginId,
  };
}
