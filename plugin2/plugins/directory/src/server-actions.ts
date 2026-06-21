"use server";

import { revalidatePath } from "next/cache";
import { runHostServerAction } from "@plugin/runtime";
import type { PersonaKind } from "@plugin/domain-rights";
import type { AddPersonResult } from "./actions.js";
import { getDenialCopy, type DirectoryPolicyId } from "./denialCopy.js";
import type { MatterEdgeKind } from "./types.js";

// Server actions surface policy denials as `result.error` containing
// the framework's policy AST. Mask before returning to the client.
function maskError(
  policyId: DirectoryPolicyId,
  raw: string | undefined,
): string {
  if (raw === undefined) return getDenialCopy(policyId).short;
  if (raw.startsWith("policy:") || raw.includes("requires ")) {
    return getDenialCopy(policyId).short;
  }
  return raw;
}

export interface AddPersonActionResult {
  readonly ok: boolean;
  readonly value?: AddPersonResult;
  readonly error?: string;
}

export async function addPersonAction(input: {
  readonly id: string;
  readonly displayName: string;
  readonly kind: PersonaKind;
  readonly role: string;
  readonly initials?: string;
}): Promise<AddPersonActionResult> {
  const result = await runHostServerAction<AddPersonResult>(
    "directory.addPerson",
    input,
  );
  if (result.ok) {
    revalidatePath("/people");
    return { ok: true, value: result.value };
  }
  return { ok: false, error: maskError("directory.addPerson", result.error) };
}

export interface MatterEdgeActionResult {
  readonly ok: boolean;
  readonly error?: string;
}

export async function attachToMatterAction(input: {
  readonly partyId: string;
  readonly matterId: string;
  readonly edgeKind: MatterEdgeKind;
}): Promise<MatterEdgeActionResult> {
  const result = await runHostServerAction(
    "directory.attachToMatter",
    input,
  );
  if (result.ok) {
    revalidatePath(`/matters/${input.matterId}`);
    revalidatePath(`/people/${input.partyId}`);
    return { ok: true };
  }
  return {
    ok: false,
    error: maskError("directory.attachToMatter", result.error),
  };
}

export async function detachFromMatterAction(input: {
  readonly partyId: string;
  readonly matterId: string;
  readonly edgeKind: MatterEdgeKind;
}): Promise<MatterEdgeActionResult> {
  const result = await runHostServerAction(
    "directory.detachFromMatter",
    input,
  );
  if (result.ok) {
    revalidatePath(`/matters/${input.matterId}`);
    revalidatePath(`/people/${input.partyId}`);
    return { ok: true };
  }
  return {
    ok: false,
    error: maskError("directory.detachFromMatter", result.error),
  };
}

export interface ChangeKindActionResult {
  readonly ok: boolean;
  readonly partyId?: string;
  readonly newKind?: PersonaKind;
  readonly error?: string;
}

export async function changeKindAction(input: {
  readonly partyId: string;
  readonly newKind: PersonaKind;
}): Promise<ChangeKindActionResult> {
  const result = await runHostServerAction<{
    readonly partyId: string;
    readonly newKind: PersonaKind;
  }>("directory.changeKind", input);
  if (result.ok) {
    revalidatePath("/people");
    revalidatePath(`/people/${input.partyId}`);
    return { ok: true, partyId: result.value.partyId, newKind: result.value.newKind };
  }
  return { ok: false, error: maskError("directory.changeKind", result.error) };
}

export interface UpdatePersonActionResult {
  readonly ok: boolean;
  readonly partyId?: string;
  readonly error?: string;
}

export async function updatePersonAction(input: {
  readonly partyId: string;
  readonly displayName?: string;
  readonly role?: string;
  readonly initials?: string;
}): Promise<UpdatePersonActionResult> {
  const result = await runHostServerAction<{ readonly partyId: string }>(
    "directory.updatePerson",
    input,
  );
  if (result.ok) {
    revalidatePath("/people");
    revalidatePath(`/people/${input.partyId}`);
    return { ok: true, partyId: result.value.partyId };
  }
  return {
    ok: false,
    error: maskError("directory.updatePerson", result.error),
  };
}

export interface AddStudentActionResult {
  readonly ok: boolean;
  readonly studentId?: string;
  readonly partyId?: string;
  readonly error?: string;
}

// Server computes receivedAt + stopgapEndsAt from the configured
// §300.323(e) timeline; the client sends only the two facts it knows.
export interface TransferInInput {
  readonly priorDistrict: string;
  readonly priorIepDate: string;
}

export async function addStudentAction(input: {
  readonly studentId: string;
  readonly displayName: string;
  readonly initials?: string;
  readonly transferIn?: TransferInInput;
}): Promise<AddStudentActionResult> {
  const result = await runHostServerAction<{
    readonly studentId: string;
    readonly partyId: string;
  }>("directory.addStudent", input);
  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/people");
    revalidatePath(`/matters/${input.studentId}`);
    return {
      ok: true,
      studentId: result.value.studentId,
      partyId: result.value.partyId,
    };
  }
  return { ok: false, error: maskError("directory.addStudent", result.error) };
}
