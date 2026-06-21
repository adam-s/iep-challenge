// useEditPersonForm — the EditPersonForm's UI state + submit orchestration as a
// hook (component-logic-separation.md). Owns the field state, the `dirty`
// derivation, and the diff-only updatePerson call. EditPersonForm consumes this
// and renders only.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updatePersonAction } from "../server-actions.js";

export interface EditPersonInitial {
  readonly partyId: string;
  readonly displayName: string;
  readonly role: string;
  readonly initials: string;
}

export interface UseEditPersonForm {
  readonly displayName: string;
  readonly setDisplayName: (v: string) => void;
  readonly role: string;
  readonly setRole: (v: string) => void;
  readonly initials: string;
  readonly setInitials: (v: string) => void;
  readonly error: string | undefined;
  readonly submitting: boolean;
  readonly dirty: boolean;
  readonly onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  readonly cancel: () => void;
}

export function useEditPersonForm(
  initial: EditPersonInitial,
): UseEditPersonForm {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [role, setRole] = useState(initial.role);
  const [initials, setInitials] = useState(initial.initials);
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const dirty =
    displayName.trim() !== initial.displayName ||
    role.trim() !== initial.role ||
    initials.trim() !== initial.initials;

  function onSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    if (!dirty) {
      router.push(`/people/${initial.partyId}`);
      return;
    }
    if (displayName.trim().length === 0) {
      setError("Display name is required.");
      return;
    }
    setSubmitting(true);
    setError(undefined);
    void (async () => {
      const result = await updatePersonAction({
        partyId: initial.partyId,
        ...(displayName.trim() !== initial.displayName
          ? { displayName: displayName.trim() }
          : {}),
        ...(role.trim() !== initial.role ? { role: role.trim() } : {}),
        ...(initials.trim() !== initial.initials
          ? { initials: initials.trim() }
          : {}),
      });
      setSubmitting(false);
      if (result.ok) {
        router.push(`/people/${initial.partyId}`);
      } else {
        setError(result.error ?? "Failed to save changes.");
      }
    })();
  }

  function cancel(): void {
    router.push(`/people/${initial.partyId}`);
  }

  return {
    displayName,
    setDisplayName,
    role,
    setRole,
    initials,
    setInitials,
    error,
    submitting,
    dirty,
    onSubmit,
    cancel,
  };
}
