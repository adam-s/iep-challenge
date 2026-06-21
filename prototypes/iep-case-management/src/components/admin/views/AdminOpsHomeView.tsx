import {
  GraduationCapIcon,
  UsersIcon,
  Building2Icon,
  FileTextIcon,
  ClipboardCheckIcon,
  HistoryIcon,
} from "lucide-react";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminKpiTile } from "../AdminKpiTile";
import {
  AdminPageBody,
  AdminSectionTitle,
  AdminInfoCard,
  AdminKpiGrid,
} from "../AdminPageBody";
import type { AdminOpsOverview } from "@/db/queries/admin-tables/overview";

export function AdminOpsHomeView({ overview }: { overview: AdminOpsOverview }) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="District operations"
        subtitle="Direct access to every entity in the system. All edits are audited."
        crumbs={[{ label: "Ops" }]}
      />
      <AdminPageBody>
        <section>
          <AdminSectionTitle>At a glance</AdminSectionTitle>
          <AdminKpiGrid>
            <AdminKpiTile
              label="Students"
              value={overview.studentsTotal.toLocaleString()}
              tone="indigo"
              href="/ops/students"
              icon={GraduationCapIcon}
            />
            <AdminKpiTile
              label="Staff"
              value={overview.staffTotal.toLocaleString()}
              tone="violet"
              href="/ops/staff"
              icon={UsersIcon}
            />
            <AdminKpiTile
              label="Schools"
              value={overview.schoolsTotal.toLocaleString()}
              tone="sky"
              href="/ops/schools"
              icon={Building2Icon}
            />
            <AdminKpiTile
              label="IEPs"
              value={overview.iepsTotal.toLocaleString()}
              tone="emerald"
              href="/ops/ieps"
              icon={FileTextIcon}
            />
            <AdminKpiTile
              label="Drafts"
              value={overview.iepVersionsDraft.toLocaleString()}
              hint="IEP versions in draft state"
              tone="amber"
              href="/ops/ieps?sort=approval_state&dir=asc"
              icon={ClipboardCheckIcon}
            />
            <AdminKpiTile
              label="Audit events"
              value={overview.auditEventsTotal.toLocaleString()}
              tone="rose"
              href="/ops/audit"
              icon={HistoryIcon}
            />
          </AdminKpiGrid>
        </section>

        <AdminInfoCard title="What lives here">
          This is the operations console. Every entity in the database has a table and a
          detail page; every edit writes to the audit log. Use the sidebar to jump to a
          domain. The <span className="font-mono text-xs">/ops/atlas</span> page renders the
          three live state machines (ARD lifecycle, discipline, progress reports) and the
          full rights graph for the tenant — useful when reasoning about why an entity is in
          the state it&apos;s in.
        </AdminInfoCard>
      </AdminPageBody>
    </div>
  );
}
