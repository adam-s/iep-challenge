import { ArrowLeft } from "lucide-react";
import { AppShell } from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { adminNav } from "../../../../lib/admin-nav";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { PlanForm } from "./plan-form";

// §504 plan composer. Lifts the prototype's plan composition onto an
// admin form whose finalize gate is `validatePlanForFinalization` from
// @iep/domain/section504, executed inside section504CreatedMutation
// (which also enforces "one plan per student" via an advisory lock and
// derives the two periodic-review clocks from the effective date).

export default async function NewSection504PlanPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const studentsAll = await services.students.listStudents(services.db, {
    limit: 500,
  });
  const studentIdsAll = studentsAll.map((s) => s.id);
  const [users, existing504, iepRows] = await Promise.all([
    services.directory.listUsers(services.db),
    // section_504_plans schema has a unique-index "one per student".
    // Surfacing students who already have a plan would let the admin
    // pick a target whose submit will fail at the DB layer with no
    // explanation; pre-filter them so the picker only shows valid
    // targets.
    services.section504.listForRegistry(services.db, {}),
    // ADR-0006 / decisions/0006-eligibility-type-and-section-504.md:
    // dual-eligibility students carry their accommodations on the IEP,
    // not on a separate §504 plan. The composer must exclude any
    // student with an active IEP so we don't accidentally create a
    // dual record that downstream queries (which assume eligibility-
    // type is single-track) will mishandle.
    studentIdsAll.length > 0
      ? services.ieps.listForStudents(services.db, studentIdsAll)
      : Promise.resolve([]),
  ]);
  const studentIdsWith504 = new Set(existing504.map((p) => p.studentId));
  const studentIdsWithIep = new Set(iepRows.map((r) => r.iep.studentId));

  const studentOptions = studentsAll
    .filter(
      (s) =>
        !studentIdsWith504.has(s.id) && !studentIdsWithIep.has(s.id),
    )
    .sort((a, b) => {
      const lastA = a.familyName.localeCompare(b.familyName);
      return lastA !== 0 ? lastA : a.givenName.localeCompare(b.givenName);
    })
    .map((s) => ({
      id: s.id,
      displayName: `${s.familyName}, ${s.givenName}`,
      grade: s.grade,
    }));

  const userOptions = users
    .slice()
    .sort((a, b) => {
      const lastA = a.familyName.localeCompare(b.familyName);
      return lastA !== 0 ? lastA : a.givenName.localeCompare(b.givenName);
    })
    .map((u) => ({
      id: u.id,
      displayName: `${u.familyName}, ${u.givenName}`,
    }));

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · §504"
        title="Open a §504 plan."
        description="The §504 committee has decided. This form records the basis, the substantially-limited life activity, the accommodations the team has set, the committee that made the placement decision, and when periodic reevaluation is due."
        actions={
          <a
            href="/admin/section-504"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to §504 plans
          </a>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <PlanForm
          students={studentOptions}
          users={userOptions}
          defaultEffectiveAt={todayIso}
        />
      </div>
    </AppShell>
  );
}
