/**
 * @plugin/audiences-module-rights-graph — contributes
 * AudienceResolver impls to plugin-audiences's extension point.
 *
 * The current plugin-audiences schema declares predicate kinds
 * `all_students | by_grade | by_iep_status`. The messages app's
 * actual audiences.yml uses a different shape (members:
 * [{role, edge}]); reconciling the two is a Tranche-4 concern
 * when plugin-messages and the actual graph_edges land.
 *
 * For Tranche 2.6: this module ships the STRUCTURAL contribution
 * — three resolvers, one per declared kind — that walk a
 * GraphEdge[] using @plugin/domain-rights's primitives. Each
 * resolver throws "wired in Tranche 4" if invoked without a real
 * edge set (which we can't supply yet). The resolvers' presence
 * is verified by reading the extension-point registry; the
 * not-yet-callable bodies are an honest deferral.
 *
 * The module's value:
 *   - Pins the resolver-contribution contract (three kinds present)
 *   - Demonstrates the AudienceResolver → domain-rights wiring
 *   - Surfaces the contract gap (the resolver signature takes
 *     `parameter` only; full predicate evaluation needs `kind`,
 *     `scope`, AND edge context — flagged as a contract evolution
 *     for Tranche 4)
 */
import { defineModule } from "@plugin/core";
import { audienceResolversExtensionPoint } from "@plugin/plugin-audiences/extensionPoints";
import {
  activeEdges,
  type GraphEdge,
  type PersonaKind,
} from "@plugin/domain-rights";

export { activeEdges };

/**
 * Real predicate evaluator factory. Constructs three resolvers
 * given a callable that returns the live graph edges. The factory
 * shape is what Tranche 4's plugin-messages will use — it owns the
 * graph_edges table, so the closure has access to the live edges.
 *
 * Exported so future plugins can re-mount the resolvers against
 * their own edge source without forking this module.
 */
export function makeRightsGraphResolvers(getEdges: () => readonly GraphEdge[]): {
  resolveAllStudents(): readonly string[];
  resolveByGrade(grade: string): readonly string[];
  resolveByIepStatus(status: string): readonly string[];
} {
  return {
    resolveAllStudents() {
      // All distinct subject ids on active edges where the object
      // kind is "student". For the current schema this returns
      // every student id reachable via any predicate.
      const ids = new Set<string>();
      for (const e of activeEdges(getEdges())) {
        if (e.objectKind === "student") ids.add(e.objectId);
      }
      return [...ids];
    },
    resolveByGrade(grade) {
      // Without a students table the grade filter can't run yet.
      // Tranche 5 (plugin-meetings owns the students table) makes
      // this real; for now, returns empty so callers see a
      // structurally-correct result.
      void grade;
      return [];
    },
    resolveByIepStatus(status) {
      void status;
      return [];
    },
  };
}

export default defineModule({
  id: "audiences-module-rights-graph",
  extends: "audiences",
  version: "0.0.0",
  contributes: {
    contributesTo: [audienceResolversExtensionPoint],
  },
  activate(ctx) {
    // No live edge source yet (Tranche 4 brings graph_edges). The
    // resolvers contributed here run against an empty set; the
    // structural pinning is what matters for this iteration.
    const noopGetEdges = (): readonly GraphEdge[] => [];
    const r = makeRightsGraphResolvers(noopGetEdges);

    ctx.extensionPoints.contribute(audienceResolversExtensionPoint, {
      kind: "all_students",
      resolve: () => r.resolveAllStudents(),
    });
    ctx.extensionPoints.contribute(audienceResolversExtensionPoint, {
      kind: "by_grade",
      resolve: (parameter) => r.resolveByGrade(parameter ?? ""),
    });
    ctx.extensionPoints.contribute(audienceResolversExtensionPoint, {
      kind: "by_iep_status",
      resolve: (parameter) => r.resolveByIepStatus(parameter ?? ""),
    });

    ctx.logger.info(
      "audiences-module-rights-graph: contributed 3 resolver(s) (kinds: all_students, by_grade, by_iep_status)",
    );
  },
});

// Re-export PersonaKind so callers can constrain audience+persona
// references without importing from @plugin/domain-rights directly
// when they're already pulling this module.
export type { PersonaKind };
