// useAddPersonForm — the AddPersonForm's UI state + submit orchestration as a
// hook (component-logic-separation.md). Owns every useState the form had, the
// multi-step server-action sequencing (addStudent → addPerson → attachToMatter)
// for each intent, and the link-to-matter derived values. Validation is
// delegated to the pure personIntake module. AddPersonForm consumes this and
// renders only.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PersonaKind } from "@plugin/domain-rights";
import {
  addPersonAction,
  addStudentAction,
  attachToMatterAction,
} from "../server-actions.js";
import {
  defaultRoleForKind,
  familyError,
  guardianNameError,
  newPartyId,
  newStudentId,
  staffEdgeKindFor,
  staffError,
  studentOnlyError,
  transferInError,
  type Intent,
} from "./personIntake.js";

export interface AssignableGuardian {
  readonly id: string;
  readonly displayName: string;
  readonly role: string;
}

export interface UseAddPersonFormArgs {
  readonly initialIntent?: Intent;
  readonly linkToMatter?: { readonly matterId: string; readonly title: string };
  readonly assignableGuardians?: readonly AssignableGuardian[];
}

export interface UseAddPersonForm {
  readonly intent: Intent;
  readonly setIntent: (i: Intent) => void;
  readonly parentName: string;
  readonly setParentName: (v: string) => void;
  readonly studentName: string;
  readonly setStudentName: (v: string) => void;
  readonly staffName: string;
  readonly setStaffName: (v: string) => void;
  readonly staffKind: PersonaKind;
  readonly changeStaffKind: (k: PersonaKind) => void;
  readonly staffRole: string;
  readonly setStaffRole: (v: string) => void;
  readonly priorDistrict: string;
  readonly setPriorDistrict: (v: string) => void;
  readonly priorIepDate: string;
  readonly setPriorIepDate: (v: string) => void;
  readonly error: string | undefined;
  readonly submitting: boolean;
  readonly onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  readonly cancel: () => void;
  // Guardian (link-to-matter, family) mode.
  readonly guardianMode: boolean;
  readonly guardianMatches: readonly AssignableGuardian[];
  readonly guardianExactMatch: AssignableGuardian | undefined;
  readonly guardianCanAddNew: boolean;
  readonly guardianTyped: string;
  readonly assignExisting: (partyId: string) => void;
}

export function useAddPersonForm(args: UseAddPersonFormArgs): UseAddPersonForm {
  const router = useRouter();
  const [intent, setIntent] = useState<Intent>(args.initialIntent ?? "family");

  const [parentName, setParentName] = useState("");
  const [studentName, setStudentName] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffKind, setStaffKind] = useState<PersonaKind>("case_manager");
  const [staffRole, setStaffRole] = useState<string>(
    defaultRoleForKind("case_manager"),
  );
  const [priorDistrict, setPriorDistrict] = useState("");
  const [priorIepDate, setPriorIepDate] = useState("");

  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  function changeStaffKind(kind: PersonaKind): void {
    setStaffKind(kind);
    setStaffRole(defaultRoleForKind(kind));
  }

  async function submitFamily(): Promise<void> {
    const fail = familyError(parentName, studentName);
    if (fail !== null) throw new Error(fail);
    const parent = parentName.trim();
    const student = studentName.trim();
    const studentId = newStudentId(student);
    const parentId = newPartyId(parent);

    const studentResult = await addStudentAction({
      studentId,
      displayName: student,
    });
    if (!studentResult.ok) {
      throw new Error(studentResult.error ?? "Failed to add student.");
    }

    const parentResult = await addPersonAction({
      id: parentId,
      displayName: parent,
      kind: "family",
      role: "Parent",
    });
    if (!parentResult.ok) {
      throw new Error(
        `${student} was added, but the parent record failed: ${parentResult.error ?? "unknown error"}. Open the student profile to add a guardian.`,
      );
    }

    const linkResult = await attachToMatterAction({
      partyId: parentId,
      matterId: studentId,
      edgeKind: "family",
    });
    if (!linkResult.ok) {
      throw new Error(
        `${parent} and ${student} were added, but the guardian link failed: ${linkResult.error ?? "unknown error"}. Open the student profile to link them.`,
      );
    }

    router.push(`/matters/${studentId}`);
  }

  async function submitTransferIn(): Promise<void> {
    const fail = transferInError(
      parentName,
      studentName,
      priorDistrict,
      priorIepDate,
    );
    if (fail !== null) throw new Error(fail);
    const parent = parentName.trim();
    const student = studentName.trim();
    const district = priorDistrict.trim();
    const iepDate = priorIepDate.trim();
    const studentId = newStudentId(student);
    const parentId = newPartyId(parent);

    // §300.323(e) clock (receivedAt + stopgapEndsAt) is computed server-side
    // from the configured iep.timelines so the rule can't drift.
    const studentResult = await addStudentAction({
      studentId,
      displayName: student,
      transferIn: { priorDistrict: district, priorIepDate: iepDate },
    });
    if (!studentResult.ok) {
      throw new Error(studentResult.error ?? "Failed to add student.");
    }

    const parentResult = await addPersonAction({
      id: parentId,
      displayName: parent,
      kind: "family",
      role: "Parent",
    });
    if (!parentResult.ok) {
      throw new Error(
        `${student} was added, but the parent record failed: ${parentResult.error ?? "unknown error"}. Open the student profile to add a guardian.`,
      );
    }

    const linkResult = await attachToMatterAction({
      partyId: parentId,
      matterId: studentId,
      edgeKind: "family",
    });
    if (!linkResult.ok) {
      throw new Error(
        `${parent} and ${student} were added, but the guardian link failed: ${linkResult.error ?? "unknown error"}. Open the student profile to link them.`,
      );
    }

    router.push(`/matters/${studentId}`);
  }

  async function submitStudentOnly(): Promise<void> {
    const fail = studentOnlyError(studentName);
    if (fail !== null) throw new Error(fail);
    const student = studentName.trim();
    const studentId = newStudentId(student);
    const result = await addStudentAction({ studentId, displayName: student });
    if (!result.ok) throw new Error(result.error ?? "Failed to add student.");
    router.push(`/matters/${studentId}`);
  }

  async function submitStaff(matterId?: string): Promise<void> {
    const fail = staffError(staffName);
    if (fail !== null) throw new Error(fail);
    const name = staffName.trim();
    const partyId = newPartyId(name);
    const role =
      staffRole.trim().length > 0
        ? staffRole.trim()
        : defaultRoleForKind(staffKind);
    const result = await addPersonAction({
      id: partyId,
      displayName: name,
      kind: staffKind,
      role,
    });
    if (!result.ok) throw new Error(result.error ?? "Failed to add person.");

    if (matterId !== undefined) {
      const edgeKind = staffEdgeKindFor(staffKind);
      if (edgeKind !== null) {
        const linkResult = await attachToMatterAction({
          partyId,
          matterId,
          edgeKind,
        });
        if (!linkResult.ok) {
          throw new Error(
            `${name} was added but the link to this student failed: ${linkResult.error ?? "unknown error"}. Open their profile to link them.`,
          );
        }
      }
      router.push(`/matters/${matterId}`);
      return;
    }
    router.push("/people");
  }

  async function submitGuardianForExisting(matterId: string): Promise<void> {
    const fail = guardianNameError(parentName);
    if (fail !== null) throw new Error(fail);
    const parent = parentName.trim();
    const parentId = newPartyId(parent);
    const personResult = await addPersonAction({
      id: parentId,
      displayName: parent,
      kind: "family",
      role: "Parent",
    });
    if (!personResult.ok) {
      throw new Error(personResult.error ?? "Failed to add guardian.");
    }
    const linkResult = await attachToMatterAction({
      partyId: parentId,
      matterId,
      edgeKind: "family",
    });
    if (!linkResult.ok) {
      throw new Error(
        `${parent} was added but the guardian link failed: ${linkResult.error ?? "unknown error"}. Open the student profile to link them.`,
      );
    }
    router.push(`/matters/${matterId}`);
  }

  // Assign an EXISTING family party as this matter's guardian — a GUARDIAN_OF
  // link only, no new Party (so we never duplicate a parent already in the
  // directory). The one-click path of the search-or-create control.
  function assignExisting(partyId: string): void {
    const matter = args.linkToMatter;
    if (matter === undefined) return;
    setError(undefined);
    setSubmitting(true);
    void (async () => {
      try {
        const linkResult = await attachToMatterAction({
          partyId,
          matterId: matter.matterId,
          edgeKind: "family",
        });
        if (!linkResult.ok) {
          throw new Error(linkResult.error ?? "Failed to assign guardian.");
        }
        router.push(`/matters/${matter.matterId}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        setSubmitting(false);
      }
    })();
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>): void {
    e.preventDefault();
    setError(undefined);
    setSubmitting(true);
    void (async () => {
      try {
        if (args.linkToMatter !== undefined && intent === "family") {
          await submitGuardianForExisting(args.linkToMatter.matterId);
        } else if (args.linkToMatter !== undefined && intent === "staff") {
          await submitStaff(args.linkToMatter.matterId);
        } else if (intent === "family") await submitFamily();
        else if (intent === "student") await submitStudentOnly();
        else if (intent === "transfer_in") await submitTransferIn();
        else await submitStaff();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setSubmitting(false);
      }
    })();
  }

  // Guardian (link-to-matter + family) mode derived values.
  const guardianMode =
    args.linkToMatter !== undefined && intent === "family";

  // Cancel returns to the matter only in guardian mode (where the user came
  // from the matter overview); every other mode returns to /people, matching
  // the pre-refactor behavior.
  function cancel(): void {
    if (guardianMode && args.linkToMatter !== undefined) {
      router.push(`/matters/${args.linkToMatter.matterId}`);
    } else {
      router.push("/people");
    }
  }
  const query = parentName.trim().toLowerCase();
  const candidates = args.assignableGuardians ?? [];
  const guardianMatches = (
    query.length === 0
      ? candidates
      : candidates.filter((g) => g.displayName.toLowerCase().includes(query))
  ).slice(0, 6);
  const guardianTyped = parentName.trim();
  const guardianExactMatch = candidates.find(
    (g) => g.displayName.trim().toLowerCase() === query,
  );
  // Add-new is allowed the moment a name is typed; never disabled on an
  // exact-name match (the assign row is right there if they meant the
  // existing parent — silently greying the button reads as "you can't add").
  const guardianCanAddNew = guardianTyped.length > 0;

  return {
    intent,
    setIntent,
    parentName,
    setParentName,
    studentName,
    setStudentName,
    staffName,
    setStaffName,
    staffKind,
    changeStaffKind,
    staffRole,
    setStaffRole,
    priorDistrict,
    setPriorDistrict,
    priorIepDate,
    setPriorIepDate,
    error,
    submitting,
    onSubmit,
    cancel,
    guardianMode,
    guardianMatches,
    guardianExactMatch,
    guardianCanAddNew,
    guardianTyped,
    assignExisting,
  };
}
