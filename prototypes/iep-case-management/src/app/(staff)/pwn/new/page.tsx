import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { persons, roleAssignments, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { deriveVisibility } from "@/lib/rights/derive";
import { PwnDrafter, type PwnLaunchContext } from "./PwnDrafter";
import { prefillFromObligation } from "@/lib/pwn/prefill";

type SearchParams = Promise<{
  student?: string;
  trigger?: string;
  scope?: string;
  obligation?: string;
}>;

const VALID_TRIGGERS = new Set([
  "propose_initiate",
  "propose_change",
  "refuse_initiate",
  "refuse_change",
]);
const VALID_SCOPES = new Set([
  "identification",
  "evaluation",
  "placement",
  "fape_provision",
]);

export default async function PwnNewPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();

  // Without a student, render in preview mode (drafter is functional but
  // the submit button is disabled).
  if (!sp.student) {
    return (
      <PwnDrafter
        ctx={null}
        preview={{ reason: "no-student", obligation: sp.obligation }}
      />
    );
  }

  // Rights gate. If the persona can't see the student, render in preview
  // mode with a banner — not a 404 — so stale links + cross-persona
  // navigation don't dead-end. The drafter has no submit affordance
  // without a ctx, so this is safe to expose.
  const edges = await getTenantStoredEdges(tenantId);
  const scope = deriveVisibility(persona, edges);
  if (
    persona.kind !== "administrator" &&
    !scope.studentIds.has(sp.student)
  ) {
    return (
      <PwnDrafter
        ctx={null}
        preview={{ reason: "rights-blocked", obligation: sp.obligation }}
      />
    );
  }

  const db = getDb();
  const [student] = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      primaryLanguage: students.primaryLanguage,
    })
    .from(students)
    .where(
      and(eq(students.tenantId, tenantId), eq(students.id, sp.student)),
    )
    .limit(1);

  if (!student) {
    return (
      <PwnDrafter
        ctx={null}
        preview={{ reason: "stale-student-id", obligation: sp.obligation }}
      />
    );
  }

  const [admin] = await db
    .select({
      id: persons.id,
      displayName: persons.displayName,
    })
    .from(persons)
    .innerJoin(roleAssignments, eq(roleAssignments.personId, persons.id))
    .where(eq(roleAssignments.roleType, "administrator"))
    .limit(1);

  // Obligation-driven prefill (e.g. an "annual review overdue" row on /
  // links here with ?obligation=annual_review). The obligation wins on
  // trigger/scope defaults; an explicit ?trigger / ?scope still overrides.
  const prefill = prefillFromObligation(sp.obligation);

  const trigger =
    sp.trigger && VALID_TRIGGERS.has(sp.trigger)
      ? (sp.trigger as PwnLaunchContext["triggerEvent"])
      : (prefill?.triggerEvent ?? "propose_change");
  const triggerScope =
    sp.scope && VALID_SCOPES.has(sp.scope)
      ? (sp.scope as PwnLaunchContext["triggerScope"])
      : (prefill?.triggerScope ?? "fape_provision");

  const ctx: PwnLaunchContext = {
    studentId: student.id,
    studentName: student.preferredName ?? student.legalName,
    parentLanguage: student.primaryLanguage,
    triggerEvent: trigger,
    triggerScope,
    reviewerName: admin?.displayName,
    prefillObligation: sp.obligation ?? undefined,
  };

  return <PwnDrafter ctx={ctx} />;
}
