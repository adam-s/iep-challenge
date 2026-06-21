import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getAtlasCounts } from "@/db/queries/admin-tables/atlas-counts";
import { buildRightsSubgraph } from "@/lib/viz/rights-subgraph";
import {
  MACHINE_LABEL,
  MACHINE_LEGAL_ANCHOR,
  MACHINE_SUMMARY,
} from "@/lib/viz/machines-registry";
import { AdminAtlasView } from "@/components/admin/views/AdminAtlasView";
import type {
  MachineId,
  RightsGraphSubject,
  StateChartSubject,
} from "@/components/viz/types";

export const dynamic = "force-dynamic";

const MACHINE_INITIAL_STATE: Record<MachineId, string> = {
  "ard-lifecycle": "proposed",
  discipline: "regular_placement",
  "progress-report": "absent",
};

export default async function AtlasPage() {
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const counts = await getAtlasCounts(tenantId);

  // One sample student for the rights graph atlas.
  const db = getDb();
  const [sample] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
    })
    .from(students)
    .where(eq(students.tenantId, tenantId))
    .orderBy(desc(students.updatedAt))
    .limit(1);

  let rightsSubject: RightsGraphSubject | null = null;
  if (sample) {
    const sub = await buildRightsSubgraph({
      tenantId,
      persona,
      focusKind: "student",
      focusId: sample.id,
    });
    rightsSubject = {
      kind: "rights-graph",
      id: `atlas:student:${sample.id}`,
      label: `Sampled subject · ${sample.preferredName ?? sample.legalName}`,
      focusNodeId: sub.focusNodeId,
      nodes: sub.nodes,
      edges: sub.edges,
      personaKind: persona.kind,
      personaNodeId: sub.personaNodeId,
    };
  }

  const machineSubjects: StateChartSubject[] = (
    Object.keys(MACHINE_LABEL) as MachineId[]
  ).map((id) => ({
    kind: "state-chart",
    id: `atlas:${id}`,
    label: `${MACHINE_LABEL[id]} — ${MACHINE_SUMMARY[id]}`,
    machineId: id,
    currentState: MACHINE_INITIAL_STATE[id],
    trajectory: [],
    legalAnchor: MACHINE_LEGAL_ANCHOR[id],
  }));

  return (
    <AdminAtlasView
      machineSubjects={machineSubjects}
      rightsSubject={rightsSubject}
      counts={counts}
    />
  );
}
