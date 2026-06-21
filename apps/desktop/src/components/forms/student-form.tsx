import type { Student } from "@/lib/db/schema";

export function StudentForm({
  student,
  action,
  submitLabel,
}: {
  student?: Student;
  action: (formData: FormData) => Promise<void>;
  submitLabel: string;
}) {
  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="First name" name="firstName" required defaultValue={student?.firstName} />
        <Field label="Last name" name="lastName" required defaultValue={student?.lastName} />
        <Field
          label="Date of birth"
          name="dateOfBirth"
          type="date"
          defaultValue={student?.dateOfBirth ?? ""}
        />
        <Field label="Grade" name="grade" defaultValue={student?.grade ?? ""} />
      </div>
      <Field
        label="Notes"
        name="notes"
        textarea
        defaultValue={student?.notes ?? ""}
      />
      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  defaultValue,
  textarea,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  textarea?: boolean;
}) {
  return (
    <label className="block">
      <span
        className="block pb-1 text-[11px] font-medium uppercase tracking-[0.08em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
        {required ? " *" : ""}
      </span>
      {textarea ? (
        <textarea
          name={name}
          rows={4}
          defaultValue={defaultValue}
          className="block w-full rounded-md border bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#5e6ad2]/30"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
        />
      ) : (
        <input
          name={name}
          type={type}
          required={required}
          defaultValue={defaultValue}
          className="block w-full rounded-md border bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#5e6ad2]/30"
          style={{
            borderColor: "var(--shell-hairline)",
            color: "var(--shell-ink)",
          }}
        />
      )}
    </label>
  );
}
