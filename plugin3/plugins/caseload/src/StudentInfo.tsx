/**
 * StudentInfo — the student's identity + demographics section on the Detail tab.
 * Matches the Family panel's format (a SectionLabel header + an Edit affordance over
 * a bordered key/value list), so the two read as siblings. Read for the team;
 * grantors (admin | case manager) edit the demographics through the consistent
 * FormDialog modal. Name is the matter title (read-only here — it's the page header;
 * editing it is a later slice). Unset fields read as "—".
 */
import { useState, type FormEvent } from "react";
import { Pencil } from "lucide-react";
import {
  Button,
  Field,
  FormDialog,
  Input,
  KeyValueRow,
  SectionLabel,
  Text,
} from "@keystone/ui";
import { useIdentity } from "@keystone/frontend-plugin-api";
import type { StudentDetailView } from "@keystone/plugin-caseload-common";
import { useStudent, type StudentPatch } from "./useStudent.js";

/** Edit the demographics — grade / date of birth / student ID — in the shared modal. */
function EditStudentDialog(props: { readonly student: StudentDetailView; readonly submitting: boolean; readonly onSubmit: (patch: StudentPatch, done: () => void) => void }) {
  const s = props.student;
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(s.grade ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(s.dateOfBirth ?? "");
  const [studentId, setStudentId] = useState(s.studentId ?? "");

  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    props.onSubmit({ grade: grade.trim(), dateOfBirth: dateOfBirth.trim(), studentId: studentId.trim() }, () => setOpen(false));
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setGrade(s.grade ?? "");
          setDateOfBirth(s.dateOfBirth ?? "");
          setStudentId(s.studentId ?? "");
        }
      }}
      trigger={
        <Button size="sm" variant="outline">
          <Pencil className="size-4" aria-hidden />
          Edit
        </Button>
      }
      title="Student details"
      description="Grade, date of birth, and student ID."
      className="max-w-md"
      onSubmit={submit}
      saveLabel="Save"
      submitting={props.submitting}
    >
      <div className="grid gap-4">
        <Field label="Grade">
          <Input value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="e.g. 3" autoFocus />
        </Field>
        <Field label="Date of birth">
          <Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
        </Field>
        <Field label="Student ID">
          <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="District ID" />
        </Field>
      </div>
    </FormDialog>
  );
}

export function StudentInfo({ matterId }: { readonly matterId: string }) {
  const me = useIdentity();
  const { student, update } = useStudent(matterId);
  const canEdit = me.kind === "administrator" || me.kind === "case_manager";
  const s = student.data;

  return (
    <div className="grid max-w-2xl gap-3">
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>Student</SectionLabel>
        {canEdit && s !== undefined ? (
          <EditStudentDialog student={s} submitting={update.isPending} onSubmit={(patch, done) => update.mutate(patch, { onSuccess: done })} />
        ) : null}
      </div>

      {student.isPending ? (
        <Text tone="muted">Loading…</Text>
      ) : student.isError || s === undefined ? (
        <p className="text-sm text-destructive">Couldn’t load student details.</p>
      ) : (
        <div className="rounded-md border px-3">
          <KeyValueRow label="Name">{s.name}</KeyValueRow>
          <KeyValueRow label="Grade">{s.grade ?? "—"}</KeyValueRow>
          <KeyValueRow label="Date of birth">{s.dateOfBirth ?? "—"}</KeyValueRow>
          <KeyValueRow label="Student ID">{s.studentId ?? "—"}</KeyValueRow>
        </div>
      )}
    </div>
  );
}
