"use client";

import { useActionState } from "react";
import { createStudent, type CreateStudentResult } from "@/app/(admin)/_actions/student";

const initialState: CreateStudentResult = { ok: true };

async function action(_prev: CreateStudentResult, formData: FormData) {
  return createStudent(formData);
}

export function AdminNewStudentForm() {
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Legal name *" name="legalName" required />
        <Field label="Preferred name" name="preferredName" />
        <Field label="Grade level" name="gradeLevel" placeholder="e.g. 04, K, 11" />
        <Field label="Primary language" name="primaryLanguage" defaultValue="en" />
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Eligibility type
          </span>
          <select
            name="eligibilityType"
            defaultValue="child_find_in_progress"
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="child_find_in_progress">child_find_in_progress</option>
            <option value="idea_eligible">idea_eligible</option>
            <option value="section_504">section_504</option>
            <option value="ineligible">ineligible</option>
            <option value="declined">declined</option>
          </select>
        </label>
      </div>
      <div className="mt-4 flex items-center justify-end gap-3">
        {state.error ? (
          <span className="text-xs text-rose-600">{state.error}</span>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create student"}
        </button>
      </div>
      <p className="mt-3 text-[11px] text-zinc-500">
        Every create writes a row to <code className="font-mono">audit_logs</code> with
        the after-hash and redirects to the new student&apos;s detail page.
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue,
  placeholder,
  required,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
        {label}
      </span>
      <input
        type="text"
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
      />
    </label>
  );
}
