import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody, AdminInfoCard, AdminSectionTitle } from "../AdminPageBody";
import { AdminDetailGrid } from "../AdminDetailGrid";
import type { AdminSchoolDetail } from "@/db/queries/admin-tables/schools";

export function AdminSchoolDetailView({ school }: { school: AdminSchoolDetail }) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title={school.name}
        subtitle={school.type === "school" ? "School" : school.type}
        crumbs={[
          { label: "Ops", href: "/ops" },
          { label: "Schools", href: "/ops/schools" },
          { label: school.name },
        ]}
      />
      <AdminPageBody>
        <AdminDetailGrid
          rows={[
            { label: "Name", value: school.name },
            { label: "Type", value: school.type },
            { label: "Parent", value: school.parent?.name ?? "—" },
            { label: "School year", value: school.schoolYear ?? "—" },
            { label: "Status", value: school.active === "true" ? "active" : "inactive" },
            { label: "Students", value: school.studentCount.toLocaleString() },
            { label: "Created", value: new Date(school.createdAt).toLocaleString() },
          ]}
        />
        <section>
          <AdminSectionTitle>Recent students at this school</AdminSectionTitle>
          {school.recentStudents.length === 0 ? (
            <AdminInfoCard>No students associated with this school.</AdminInfoCard>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {school.recentStudents.map((s) => (
                <Link
                  key={s.id}
                  href={`/ops/students/${s.id}`}
                  className="rounded-md border border-zinc-200 bg-white p-3 hover:bg-indigo-50/50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-indigo-950/20"
                >
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">
                    {s.preferredName ?? s.legalName}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {s.gradeLevel ? `Grade ${s.gradeLevel}` : "—"}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </AdminPageBody>
    </div>
  );
}
