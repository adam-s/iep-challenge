"use client";

/**
 * AssignmentAddForm — one form, three kinds.
 *
 * Iter 73. Renders a person picker + a submit button; routes to the
 * matching meetings.add* action based on the `kind` prop. The
 * candidate list is pre-filtered server-side via
 * MeetingsApi.eligibleKindsForRole() — this form trusts that input
 * (it's a presentation-only filter; the action handler validates
 * existence but not kind-eligibility at the iter-73 layer).
 */
import { useState, useTransition } from "react";
import {
  Button,
  Field,
  Select,
  useNavigation,
  useServerAction,
} from "@plugin/ui";
import {
  addCaseManagershipActionRef,
  addStudentPersonaLinkActionRef,
  addTeacherAssignmentActionRef,
} from "../apiRefs.js";

export type AssignmentKind = "case_manager" | "teacher" | "student_persona";

export interface AssignmentAddFormProps {
  readonly kind: AssignmentKind;
  readonly studentId: string;
  readonly addLabel: string;
  readonly candidates: ReadonlyArray<{
    readonly id: string;
    readonly displayName: string;
    readonly kind: string;
  }>;
}

export function AssignmentAddForm({
  kind,
  studentId,
  addLabel,
  candidates,
}: AssignmentAddFormProps): React.ReactElement {
  const router = useNavigation();
  // Pick the right action ref by kind. All three share the same
  // input/output shape so the call site is uniform.
  const caseManagerAction = useServerAction(addCaseManagershipActionRef);
  const teacherAction = useServerAction(addTeacherAssignmentActionRef);
  const studentPersonaAction = useServerAction(addStudentPersonaLinkActionRef);
  const action =
    kind === "case_manager"
      ? caseManagerAction
      : kind === "teacher"
        ? teacherAction
        : studentPersonaAction;

  const [personId, setPersonId] = useState<string>(candidates[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setError(null);
    if (personId.length === 0) {
      setError("Pick a person.");
      return;
    }
    startTransition(async () => {
      const result = await action({ personId, studentId });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      data-form={`add-${kind}`}
      className="flex flex-col gap-3 rounded-md border p-3"
      style={{
        borderColor: "var(--ui-hairline)",
        background: "var(--ui-surface)",
      }}
    >
      <Field label="Person" required>
        <Select
          name="personId"
          value={personId}
          onChange={(v) => setPersonId(v)}
          searchable
          placeholder="Pick a person"
          options={candidates.map((c) => ({
            value: c.id,
            label: c.displayName,
            sublabel: c.kind.replace(/_/g, " "),
          }))}
        />
      </Field>
      {error !== null && (
        <p
          className="text-xs text-danger"
          
          data-form-error
        >
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button
          type="submit"
          variant="subtle"
          loading={pending}
          disabled={personId.length === 0}
        >
          {addLabel}
        </Button>
      </div>
    </form>
  );
}
