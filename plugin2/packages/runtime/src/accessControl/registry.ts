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

interface Contributed<T> {
  readonly contributedBy: string;
  readonly def: T;
}

export interface ProjectionCompiled {
  readonly predicate: string | null;
  readonly predicateColumn: string | null;
  readonly tableSqlName: string;
  readonly subjectColumn: string;
  readonly objectColumn: string;
  readonly validityStartColumn?: string;
  readonly validityEndColumn?: string;
  readonly contributedBy: string;
}

export interface DuplicateContribution {
  readonly kind: "personaKind" | "nodeKind" | "predicate" | "policy";
  readonly id: string;
   
  readonly firstOwner: string;
   
  readonly secondOwner: string;
}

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

  duplicates(): readonly DuplicateContribution[] {
    return this.#duplicates;
  }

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
            p.predicate ?? `*column:${p.predicateColumn ?? "?"}`,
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

  policies(): readonly PolicyDef[] {
    return [...this.#policies.values()].map((c) => c.def);
  }

  predicates(): readonly PredicateDef[] {
    return [...this.#predicates.values()].map((c) => c.def);
  }

  projections(): readonly ProjectionCompiled[] {
    return this.#projections;
  }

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

      
      duplicates.push({
        kind,
        id: item.id,
        firstOwner: existing.contributedBy,
        secondOwner: pluginId,
      });
      continue;
    }

    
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

  
  const predicate =
    typeof proj.predicate === "string" ? proj.predicate : null;
  const predicateColumn =
    typeof proj.predicate === "string" ? null : proj.predicate.fromColumn;
  return {
    predicate,
    predicateColumn,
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
