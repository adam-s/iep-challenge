import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminTabs, type AdminTabDef } from "../AdminTabs";
import { AdminDetailGrid } from "../AdminDetailGrid";
import { AdminInfoCard } from "../AdminPageBody";
import { AdminStudentBioForm } from "../forms/AdminStudentBioForm";
import type { AdminStudentDetail } from "@/db/queries/admin-tables/students";

export type StudentTabKey =
  | "overview"
  | "bio"
  | "iep"
  | "evaluations"
  | "ards"
  | "discipline"
  | "consents"
  | "disclosures"
  | "records"
  | "family"
  | "rights"
  | "audit";

const TAB_LABELS: Record<StudentTabKey, string> = {
  overview: "Overview",
  bio: "Bio",
  iep: "IEPs",
  evaluations: "Evaluations",
  ards: "ARDs",
  discipline: "Discipline",
  consents: "Consents",
  disclosures: "Disclosures",
  records: "Records",
  family: "Family",
  rights: "Rights",
  audit: "Audit",
};

export function AdminStudentDetailView({
  student,
  activeTab,
  rightsSlot,
  auditSlot,
}: {
  student: AdminStudentDetail;
  activeTab: StudentTabKey;
  rightsSlot?: React.ReactNode;
  auditSlot?: React.ReactNode;
}) {
  const baseHref = `/ops/students/${student.id}`;
  const tabs: AdminTabDef[] = (
    Object.keys(TAB_LABELS) as StudentTabKey[]
  ).map((k) => ({
    href: k === "overview" ? baseHref : `${baseHref}?tab=${k}`,
    label: TAB_LABELS[k],
    count:
      k === "iep"
        ? student.iepVersions.length
        : k === "family"
          ? student.legalParties.length
          : undefined,
  }));
  const activeHref = activeTab === "overview" ? baseHref : `${baseHref}?tab=${activeTab}`;

  const display = student.preferredName ?? student.legalName;
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title={display}
        subtitle={
          student.preferredName && student.preferredName !== student.legalName
            ? `Legal: ${student.legalName}`
            : undefined
        }
        crumbs={[
          { label: "Ops", href: "/ops" },
          { label: "Students", href: "/ops/students" },
          { label: display },
        ]}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 uppercase tracking-wider text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {student.eligibilityType}
            </span>
            {student.gradeLevel ? (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                Grade {student.gradeLevel}
              </span>
            ) : null}
            {student.schoolName ? (
              <span className="text-zinc-500">{student.schoolName}</span>
            ) : null}
            {student.suspectedDisabilityFlag ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 uppercase tracking-wider text-amber-900">
                §300.534 suspected
              </span>
            ) : null}
          </div>
        }
      />
      <AdminTabs tabs={tabs} activeHref={activeHref} />
      <AdminPageBody>
        {activeTab === "overview" ? <OverviewTab student={student} /> : null}
        {activeTab === "bio" ? <BioTab student={student} /> : null}
        {activeTab === "iep" ? <IepTab student={student} /> : null}
        {activeTab === "evaluations" ? <PendingTab label="Evaluations" /> : null}
        {activeTab === "ards" ? <PendingTab label="ARDs" /> : null}
        {activeTab === "discipline" ? <PendingTab label="Discipline" /> : null}
        {activeTab === "consents" ? <PendingTab label="Consents" /> : null}
        {activeTab === "disclosures" ? <PendingTab label="Disclosures" /> : null}
        {activeTab === "records" ? <PendingTab label="Records requests" /> : null}
        {activeTab === "family" ? <FamilyTab student={student} /> : null}
        {activeTab === "rights" ? <>{rightsSlot ?? <PendingTab label="Rights graph" />}</> : null}
        {activeTab === "audit" ? <>{auditSlot ?? <PendingTab label="Audit log" />}</> : null}
      </AdminPageBody>
    </div>
  );
}

function OverviewTab({ student }: { student: AdminStudentDetail }) {
  const activeIep = student.iepVersions.find((v) => v.supersededAt === null);
  return (
    <>
      <AdminDetailGrid
        rows={[
          { label: "Display name", value: student.preferredName ?? student.legalName },
          { label: "Legal name", value: student.legalName },
          { label: "Grade", value: student.gradeLevel ?? "—" },
          { label: "School", value: student.schoolName ?? "—" },
          { label: "Eligibility", value: student.eligibilityType },
          { label: "Primary language", value: student.primaryLanguage },
          { label: "Active case managers", value: student.caseManagers.map((c) => c.displayName).join(", ") || "—" },
          {
            label: "Current IEP",
            value: activeIep
              ? `v${activeIep.versionNumber} (${activeIep.approvalState})`
              : "None",
          },
        ]}
      />
      <AdminInfoCard title="Quick navigation">
        Use the tabs above to inspect this student&apos;s IEP history, family/legal parties,
        or the rights graph centered on them. Every change is recorded in the audit
        log under the actor&apos;s identity.
      </AdminInfoCard>
    </>
  );
}

function BioTab({ student }: { student: AdminStudentDetail }) {
  const externalIds = Object.entries(student.externalIds ?? {});
  return (
    <>
      <AdminDetailGrid
        rows={[
          { label: "Legal name", value: student.legalName },
          { label: "Preferred name", value: student.preferredName ?? "—" },
          {
            label: "Date of birth",
            value: student.dob ? new Date(student.dob).toLocaleDateString() : "—",
          },
          { label: "Grade level", value: student.gradeLevel ?? "—" },
          { label: "Status", value: student.status },
          { label: "Primary language", value: student.primaryLanguage },
          { label: "Eligibility type", value: student.eligibilityType },
          {
            label: "Suspected disability flag",
            value: student.suspectedDisabilityFlag ? "Yes (§300.534)" : "No",
          },
          {
            label: "Created",
            value: new Date(student.createdAt).toLocaleString(),
          },
          {
            label: "Last updated",
            value: new Date(student.updatedAt).toLocaleString(),
          },
        ]}
      />
      <AdminStudentBioForm
        studentId={student.id}
        initial={{
          preferredName: student.preferredName,
          gradeLevel: student.gradeLevel,
          status: student.status,
          primaryLanguage: student.primaryLanguage,
        }}
      />
      {externalIds.length > 0 ? (
        <AdminInfoCard title="External IDs">
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {externalIds.map(([k, v]) => (
              <li key={k} className="font-mono text-xs">
                <span className="text-zinc-500">{k}:</span> {String(v)}
              </li>
            ))}
          </ul>
        </AdminInfoCard>
      ) : null}
    </>
  );
}

function IepTab({ student }: { student: AdminStudentDetail }) {
  if (student.iepVersions.length === 0) {
    return (
      <AdminInfoCard title="No IEP versions">
        This student does not have any IEP versions on file. If they are eligibility
        type <code className="font-mono text-xs">child_find_in_progress</code>, that&apos;s
        expected — start a referral via the staff workflow.
      </AdminInfoCard>
    );
  }
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900/80 dark:text-zinc-400">
          <tr>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Version</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Status</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Effective</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider">Superseded</th>
            <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider"></th>
          </tr>
        </thead>
        <tbody>
          {student.iepVersions.map((v) => (
            <tr key={v.id} className="border-t border-zinc-100 dark:border-zinc-800">
              <td className="px-3 py-2 font-mono text-xs">v{v.versionNumber}</td>
              <td className="px-3 py-2">
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] uppercase tracking-wider dark:bg-zinc-800">
                  {v.approvalState}
                </span>
              </td>
              <td className="px-3 py-2 tabular-nums">
                {new Date(v.effectiveAt).toLocaleDateString()}
              </td>
              <td className="px-3 py-2 tabular-nums text-zinc-500">
                {v.supersededAt ? new Date(v.supersededAt).toLocaleDateString() : "—"}
              </td>
              <td className="px-3 py-2 text-right">
                <Link
                  href={`/ops/ieps/${v.id}`}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Open →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FamilyTab({ student }: { student: AdminStudentDetail }) {
  if (student.legalParties.length === 0) {
    return (
      <AdminInfoCard title="No legal parties on file">
        No <code className="font-mono text-xs">IS_LEGAL_PARTY_FOR</code> edges are
        active for this student. If a parent should be on file, add one through the
        Families page or the rights graph editor.
      </AdminInfoCard>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {student.legalParties.map((p) => (
        <div
          key={p.personId}
          className="rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-center justify-between">
            <div className="font-medium text-zinc-900 dark:text-zinc-100">
              {p.displayName}
            </div>
            {p.partyType ? (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] uppercase tracking-wider text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {p.partyType.replace(/_/g, " ")}
              </span>
            ) : null}
          </div>
          <Link
            href={`/ops/families/${p.personId}`}
            className="mt-2 inline-block text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Open person →
          </Link>
        </div>
      ))}
    </div>
  );
}

function PendingTab({ label }: { label: string }) {
  return (
    <AdminInfoCard title={`${label} — coming up`}>
      This tab will list the {label.toLowerCase()} for this student in a follow-up
      phase. The list page for this entity is already linked in the sidebar.
    </AdminInfoCard>
  );
}
