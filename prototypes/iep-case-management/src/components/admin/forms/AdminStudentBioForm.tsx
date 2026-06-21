"use client";

import { useActionState } from "react";
import { updateStudentBio, type UpdateBioResult } from "@/app/(admin)/_actions/student";

const initialState: UpdateBioResult = { ok: true };

async function action(_prev: UpdateBioResult, formData: FormData) {
  return updateStudentBio(formData);
}

export function AdminStudentBioForm({
  studentId,
  initial,
}: {
  studentId: string;
  initial: {
    preferredName: string | null;
    gradeLevel: string | null;
    status: string;
    primaryLanguage: string;
  };
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <input type="hidden" name="studentId" value={studentId} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field
          label="Preferred name"
          name="preferredName"
          defaultValue={initial.preferredName ?? ""}
          placeholder="Leave blank to clear"
        />
        <Field
          label="Grade level"
          name="gradeLevel"
          defaultValue={initial.gradeLevel ?? ""}
          placeholder="e.g. 04, K, 11"
        />
        <Field label="Status" name="status" defaultValue={initial.status} />
        <Field
          label="Primary language"
          name="primaryLanguage"
          defaultValue={initial.primaryLanguage}
        />
      </div>
      <div className="mt-4 flex items-center justify-end gap-3">
        {state.error ? (
          <span className="text-xs text-rose-600">{state.error}</span>
        ) : !state.ok ? null : pending ? null : (
          <span className="text-xs text-emerald-600">Saved.</span>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
      <p className="mt-3 text-[11px] text-zinc-500">
        Every save writes an entry to <code className="font-mono">audit_logs</code> with the
        before / after hash. Visible on the Audit tab.
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue,
  placeholder,
}: {
  label: string;
  name: string;
  defaultValue: string;
  placeholder?: string;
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
        className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
      />
    </label>
  );
}
