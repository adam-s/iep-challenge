import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildSubgraph } from "@/db/queries/subgraph";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import type { EdgePredicate, NodeKind } from "@/types/graph";

const NODE_KINDS: NodeKind[] = [
  "person",
  "student",
  "org_unit",
  "section",
  "student_group",
  "iep_version",
  "goal",
  "support",
  "service_plan",
  "task",
  "evidence",
  "communication_thread",
  "consent_record",
  "meeting",
];

const PREDICATES: EdgePredicate[] = [
  "HAS_ROLE",
  "SCOPED_TO",
  "GUARDIAN_OF",
  "TEACHES",
  "ENROLLED_IN",
  "MEMBER_OF",
  "PROVIDES_SERVICE_TO",
  "CASE_MANAGES",
  "HAS_ACTIVE_IEP",
  "CONTAINS",
  "RESPONSIBLE_FOR",
  "MUST_BE_INFORMED_OF",
  "OWNS",
  "ESCALATES_TO",
  "PROVES_NOTICE_FOR",
  "EVIDENCES",
  "ABOUT",
  "AUTHORIZES",
  "LIMITS",
  "MAY_VIEW",
  "MAY_MESSAGE_ABOUT",
  "MAY_RETRIEVE",
];

const querySchema = z.object({
  focalKind: z.enum(NODE_KINDS as [NodeKind, ...NodeKind[]]).optional(),
  focalId: z.string().uuid().optional(),
  depth: z.coerce.number().int().min(1).max(3).optional(),
  predicates: z.string().optional(), // CSV
  asOf: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid query", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();

  // Default focal: the persona itself.
  const focal = {
    kind: parsed.data.focalKind ?? "person",
    id: parsed.data.focalId ?? persona.personId,
  };

  const predicates = parsed.data.predicates
    ? (parsed.data.predicates
        .split(",")
        .filter((p) => PREDICATES.includes(p as EdgePredicate)) as EdgePredicate[])
    : undefined;

  const result = await buildSubgraph({
    tenantId,
    focal,
    depth: parsed.data.depth,
    predicates,
    persona,
    asOf: parsed.data.asOf,
  });

  return NextResponse.json({
    persona: { kind: persona.kind, displayName: persona.displayName },
    focal: result.focal,
    nodes: result.nodes,
    edges: result.edges,
    hitNodeCap: result.hitNodeCap,
  });
}
