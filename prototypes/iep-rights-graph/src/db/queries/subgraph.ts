import { and, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import dagre from "@dagrejs/dagre";
import {
  goals,
  graphEdges,
  iepVersions,
  orgUnits,
  persons,
  sections,
  servicePlans,
  studentGroups,
  students,
  supportObligations,
} from "@/db/schema";
import { getDb } from "@/db/client";
import type {
  ActingPersona,
  EdgePredicate,
  GraphEdge,
  GraphNode,
  LayoutedGraphNode,
  NodeKind,
} from "@/types/graph";
import { filterVisibleEdges, STORED_PREDICATES } from "@/lib/rights/derive";
import { DEBUG } from "@/lib/debug";

export interface BuildSubgraphArgs {
  tenantId: string;
  /** Focal node — graph is rooted here. */
  focal: { kind: NodeKind; id: string };
  /** Hop depth from the focal node. Default 2. Capped at 3. */
  depth?: number;
  /** Restrict to these predicates. Empty/undefined = all. */
  predicates?: EdgePredicate[];
  /** Acting persona. Edges not visible to the persona are dropped. */
  persona: ActingPersona;
  /** ISO timestamp; only edges whose validity covers this point are returned. */
  asOf?: string;
  /** "stored" | "all" — derived edges are computed elsewhere; v1 omits them. */
  edgeMode?: "stored" | "all";
  /** Cap node count for safety. Default 150. */
  maxNodes?: number;
}

export interface BuildSubgraphResult {
  nodes: LayoutedGraphNode[];
  edges: GraphEdge[];
  focal: LayoutedGraphNode | null;
  hitNodeCap: boolean;
}

const DEFAULT_DEPTH = 2;
const DEFAULT_MAX_NODES = 150;
const NODE_WIDTH = 220;
const NODE_HEIGHT = 84;

export async function buildSubgraph(
  args: BuildSubgraphArgs,
): Promise<BuildSubgraphResult> {
  const depth = Math.min(args.depth ?? DEFAULT_DEPTH, 3);
  const maxNodes = args.maxNodes ?? DEFAULT_MAX_NODES;
  const edgeMode = args.edgeMode ?? "stored";
  const asOf = args.asOf ? new Date(args.asOf) : new Date();
  const db = getDb();

  // Walk outward from the focal node, expanding by hop until depth is exhausted
  // or maxNodes is hit.
  type NodeRef = { kind: NodeKind; id: string };
  const visitedNodes = new Map<string, NodeRef>();
  const collectedEdges: GraphEdge[] = [];
  let frontier: NodeRef[] = [args.focal];
  visitedNodes.set(nodeKey(args.focal), args.focal);
  let hitNodeCap = false;

  for (let hop = 0; hop < depth; hop++) {
    if (frontier.length === 0) break;
    const subjectIds = frontier.map((n) => n.id);

    // Edges where any frontier node is subject OR object.
    const rows = await db
      .select()
      .from(graphEdges)
      .where(
        and(
          eq(graphEdges.tenantId, args.tenantId),
          edgeMode === "stored" ? eq(graphEdges.derived, false) : sql`true`,
          temporalCovers(asOf),
          or(
            inArray(graphEdges.subjectId, subjectIds),
            inArray(graphEdges.objectId, subjectIds),
          ),
        ),
      );

    const nextFrontier: NodeRef[] = [];
    for (const r of rows) {
      if (
        args.predicates &&
        args.predicates.length > 0 &&
        !args.predicates.includes(r.predicate as EdgePredicate)
      ) {
        continue;
      }
      const e: GraphEdge = {
        id: r.id,
        predicate: r.predicate as EdgePredicate,
        subjectKind: r.subjectKind as NodeKind,
        subjectId: r.subjectId,
        objectKind: r.objectKind as NodeKind,
        objectId: r.objectId,
        derived: r.derived,
        sourceBasis: r.sourceBasis,
        sourceRef: r.sourceRef ?? undefined,
        startAt: r.startAt?.toISOString() ?? null,
        endAt: r.endAt?.toISOString() ?? null,
      };
      collectedEdges.push(e);

      const subj: NodeRef = { kind: e.subjectKind, id: e.subjectId };
      const obj: NodeRef = { kind: e.objectKind, id: e.objectId };
      for (const n of [subj, obj]) {
        const k = nodeKey(n);
        if (!visitedNodes.has(k)) {
          if (visitedNodes.size >= maxNodes) {
            hitNodeCap = true;
            continue;
          }
          visitedNodes.set(k, n);
          nextFrontier.push(n);
        }
      }
    }
    frontier = nextFrontier;
  }

  // Persona filter — only show edges/nodes the persona can see.
  const visibleEdges = filterVisibleEdges(args.persona, collectedEdges);
  // Re-derive node set from the visible edges + focal.
  const visibleNodes = new Map<string, NodeRef>();
  visibleNodes.set(nodeKey(args.focal), args.focal);
  for (const e of visibleEdges) {
    visibleNodes.set(
      nodeKey({ kind: e.subjectKind, id: e.subjectId }),
      { kind: e.subjectKind, id: e.subjectId },
    );
    visibleNodes.set(
      nodeKey({ kind: e.objectKind, id: e.objectId }),
      { kind: e.objectKind, id: e.objectId },
    );
  }

  // Deduplicate edges (a hop can add the same edge twice when both endpoints are in frontier).
  const seenEdgeIds = new Set<string>();
  const dedupedEdges = visibleEdges.filter((e) => {
    if (seenEdgeIds.has(e.id)) return false;
    seenEdgeIds.add(e.id);
    return true;
  });

  // Hydrate node labels per kind.
  const nodes = await hydrateLabels(args.tenantId, [...visibleNodes.values()]);

  // Layout via dagre.
  const positioned = layoutNodes(nodes, dedupedEdges);
  const focalNode = positioned.find(
    (n) => n.id === args.focal.id && n.kind === args.focal.kind,
  ) ?? null;

  DEBUG("subgraph", "result", () => ({
    focal: args.focal,
    depth,
    nodeCount: positioned.length,
    edgeCount: dedupedEdges.length,
    hitNodeCap,
    persona: args.persona.kind,
  }));

  return {
    nodes: positioned,
    edges: dedupedEdges,
    focal: focalNode,
    hitNodeCap,
  };
}

function nodeKey(n: { kind: NodeKind; id: string }): string {
  return `${n.kind}:${n.id}`;
}

function temporalCovers(asOf: Date) {
  return and(
    or(isNull(graphEdges.startAt), lte(graphEdges.startAt, asOf)),
    or(isNull(graphEdges.endAt), gte(graphEdges.endAt, asOf)),
  );
}

async function hydrateLabels(
  tenantId: string,
  refs: { kind: NodeKind; id: string }[],
): Promise<GraphNode[]> {
  const byKind = new Map<NodeKind, string[]>();
  for (const r of refs) {
    byKind.set(r.kind, [...(byKind.get(r.kind) ?? []), r.id]);
  }
  const labelMap = new Map<string, { label: string; attrs?: Record<string, unknown> }>();
  const db = getDb();

  if (byKind.has("person")) {
    const rows = await db
      .select()
      .from(persons)
      .where(
        and(
          eq(persons.tenantId, tenantId),
          inArray(persons.id, byKind.get("person")!),
        ),
      );
    for (const p of rows) {
      labelMap.set(`person:${p.id}`, {
        label: p.displayName,
        attrs: { email: p.email },
      });
    }
  }
  if (byKind.has("student")) {
    const rows = await db
      .select()
      .from(students)
      .where(
        and(
          eq(students.tenantId, tenantId),
          inArray(students.id, byKind.get("student")!),
        ),
      );
    for (const s of rows) {
      labelMap.set(`student:${s.id}`, {
        label: s.preferredName ?? s.legalName,
        attrs: { gradeLevel: s.gradeLevel },
      });
    }
  }
  if (byKind.has("section")) {
    const rows = await db
      .select()
      .from(sections)
      .where(
        and(
          eq(sections.tenantId, tenantId),
          inArray(sections.id, byKind.get("section")!),
        ),
      );
    for (const s of rows) {
      labelMap.set(`section:${s.id}`, {
        label: s.title,
        attrs: { courseCode: s.courseCode, term: s.term },
      });
    }
  }
  if (byKind.has("org_unit")) {
    const rows = await db
      .select()
      .from(orgUnits)
      .where(
        and(
          eq(orgUnits.tenantId, tenantId),
          inArray(orgUnits.id, byKind.get("org_unit")!),
        ),
      );
    for (const o of rows) {
      labelMap.set(`org_unit:${o.id}`, {
        label: o.name,
        attrs: { type: o.type },
      });
    }
  }
  if (byKind.has("iep_version")) {
    const rows = await db
      .select()
      .from(iepVersions)
      .where(
        and(
          eq(iepVersions.tenantId, tenantId),
          inArray(iepVersions.id, byKind.get("iep_version")!),
        ),
      );
    for (const v of rows) {
      labelMap.set(`iep_version:${v.id}`, {
        label: `IEP v${v.versionNumber}`,
        attrs: {
          effectiveAt: v.effectiveAt.toISOString(),
          approvalState: v.approvalState,
          summary: v.summary,
        },
      });
    }
  }
  if (byKind.has("goal")) {
    const rows = await db
      .select()
      .from(goals)
      .where(
        and(
          eq(goals.tenantId, tenantId),
          inArray(goals.id, byKind.get("goal")!),
        ),
      );
    for (const g of rows) {
      labelMap.set(`goal:${g.id}`, {
        label: `Goal — ${g.domain}`,
        attrs: { statement: g.statement },
      });
    }
  }
  if (byKind.has("support")) {
    const rows = await db
      .select()
      .from(supportObligations)
      .where(
        and(
          eq(supportObligations.tenantId, tenantId),
          inArray(supportObligations.id, byKind.get("support")!),
        ),
      );
    for (const s of rows) {
      labelMap.set(`support:${s.id}`, {
        label: s.supportType,
        attrs: { description: s.description },
      });
    }
  }
  if (byKind.has("service_plan")) {
    const rows = await db
      .select()
      .from(servicePlans)
      .where(
        and(
          eq(servicePlans.tenantId, tenantId),
          inArray(servicePlans.id, byKind.get("service_plan")!),
        ),
      );
    for (const s of rows) {
      labelMap.set(`service_plan:${s.id}`, {
        label: s.serviceType,
        attrs: { minutes: s.minutes, frequency: s.frequency },
      });
    }
  }
  if (byKind.has("student_group")) {
    const rows = await db
      .select()
      .from(studentGroups)
      .where(
        and(
          eq(studentGroups.tenantId, tenantId),
          inArray(studentGroups.id, byKind.get("student_group")!),
        ),
      );
    for (const g of rows) {
      labelMap.set(`student_group:${g.id}`, {
        label: g.name,
        attrs: { groupType: g.groupType },
      });
    }
  }

  return refs.map((r) => {
    const meta = labelMap.get(`${r.kind}:${r.id}`);
    return {
      id: r.id,
      kind: r.kind,
      label: meta?.label ?? `${r.kind} ${r.id.slice(0, 6)}`,
      attributes: meta?.attrs,
    };
  });
}

function layoutNodes(nodes: GraphNode[], edges: GraphEdge[]): LayoutedGraphNode[] {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", ranksep: 90, nodesep: 36, edgesep: 16 });
  g.setDefaultEdgeLabel(() => ({}));

  for (const n of nodes) {
    g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const e of edges) {
    if (g.hasNode(e.subjectId) && g.hasNode(e.objectId)) {
      g.setEdge(e.subjectId, e.objectId);
    }
  }
  dagre.layout(g);

  return nodes.map((n) => {
    const pos = g.node(n.id);
    return {
      ...n,
      position: pos
        ? { x: pos.x - NODE_WIDTH / 2, y: pos.y - NODE_HEIGHT / 2 }
        : { x: 0, y: 0 },
    };
  });
}

/** Predicates considered "stored" — exposed for the API filter parser. */
export { STORED_PREDICATES };
