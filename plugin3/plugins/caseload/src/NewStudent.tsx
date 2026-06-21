/**
 * NewStudent — the "open a new case" affordance on the caseload. A FormDialog that
 * captures the student AND their parent/guardian together (the journey can't move
 * without a parent — §300.30), using the shared GuardianFields (typeahead: pick an
 * existing family person or create one inline + relationship). On submit it mints
 * the matter, attaches the guardian via a GUARDIAN_OF edge carrying the
 * relationship, and navigates to the new student. The server enforces the create
 * gate; this button is an AFFORDANCE shown to staff (admin | case manager).
 */
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { Button, Field, FormDialog, Input, SectionLabel } from "@keystone/ui";
import { useRouteRef } from "@keystone/frontend-plugin-api";
import { studentDetailRoute } from "./routes.js";
import { useCreateStudent } from "./useCreateStudent.js";
import { GuardianFields, EMPTY_GUARDIAN, toGuardianInput, type GuardianFormValue } from "./GuardianFields.js";

export function NewStudent() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [guardian, setGuardian] = useState<GuardianFormValue>(EMPTY_GUARDIAN);
  const { create } = useCreateStudent();
  const detailPath = useRouteRef(studentDetailRoute);
  const navigate = useNavigate();

  const reset = (): void => {
    setName("");
    setGuardian(EMPTY_GUARDIAN);
  };

  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const trimmedName = name.trim();
    const guardianInput = toGuardianInput(guardian);
    if (trimmedName === "" || guardianInput === null) return;
    create.mutate(
      { name: trimmedName, guardian: guardianInput },
      {
        onSuccess: ({ matterId }) => {
          setOpen(false);
          reset();
          navigate(detailPath({ matterId, tab: "detail" }));
        },
      },
    );
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
      trigger={
        <Button size="sm">
          <UserPlus className="size-4" aria-hidden />
          New student
        </Button>
      }
      title="Add a student"
      description="Open a case for the student and their parent or guardian."
      className="max-w-md"
      onSubmit={submit}
      saveLabel="Add student"
      submitting={create.isPending}
    >
      <div className="grid gap-4">
        <Field label="Student name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoFocus />
        </Field>
        <SectionLabel>Parent / guardian</SectionLabel>
        <GuardianFields value={guardian} onChange={setGuardian} />
      </div>
    </FormDialog>
  );
}
