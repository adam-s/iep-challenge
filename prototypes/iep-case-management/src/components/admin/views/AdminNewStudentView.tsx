import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody, AdminInfoCard } from "../AdminPageBody";
import { AdminNewStudentForm } from "../forms/AdminNewStudentForm";

export function AdminNewStudentView() {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="New student"
        subtitle="Provision a student row in this tenant. Eligibility type drives the workflow path (child-find vs IDEA vs §504)."
        crumbs={[
          { label: "Ops", href: "/ops" },
          { label: "Students", href: "/ops/students" },
          { label: "New" },
        ]}
      />
      <AdminPageBody>
        <AdminNewStudentForm />
        <AdminInfoCard title="What this does not do">
          This form creates the bare row — it does not assign a case manager or
          attach a legal party. To complete the setup, open the new student&apos;s
          detail page and use the Family and Staff sections to add the
          IS_LEGAL_PARTY_FOR and CASE_MANAGES edges.
        </AdminInfoCard>
      </AdminPageBody>
    </div>
  );
}
