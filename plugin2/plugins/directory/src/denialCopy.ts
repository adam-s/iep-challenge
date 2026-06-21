// Plain-language copy for directory action denials. The access-control
// evaluator's `reason` string is internal vocabulary (e.g. `requires role
// "administrator"; principal is "case_manager"`) and must never reach a user.

export type DirectoryPolicyId =
  | "directory.addPerson"
  | "directory.addStudent"
  | "directory.updatePerson"
  | "directory.changeKind"
  | "directory.attachToMatter"
  | "directory.detachFromMatter"
  | "directory.grantEdge"
  | "directory.revokeEdge";

interface DenialCopy {
  readonly short: string;
  readonly long: string;
}

const COPY: Readonly<Record<DirectoryPolicyId, DenialCopy>> = {
  "directory.addPerson": {
    short: "Only case managers and administrators can add people.",
    long: "Switch to a case manager or administrator persona to add someone, or ask an administrator to add them for you.",
  },
  "directory.addStudent": {
    short: "Only case managers and administrators can add students.",
    long: "Switch to a case manager or administrator persona to add a student, or ask an administrator to add them for you.",
  },
  "directory.updatePerson": {
    short: "Only administrators can change a person's profile.",
    long: "Ask an administrator to update this person.",
  },
  "directory.changeKind": {
    short: "Only administrators can change someone's role.",
    long: "Ask an administrator to change this person's role.",
  },
  "directory.attachToMatter": {
    short: "You can only link people to students on your caseload.",
    long: "Case managers can link people to students they manage; administrators can link anyone.",
  },
  "directory.detachFromMatter": {
    short: "You can only unlink people from students on your caseload.",
    long: "Case managers can unlink people from students they manage; administrators can unlink anyone.",
  },
  "directory.grantEdge": {
    short: "Only administrators can grant relationships directly.",
    long: "Ask an administrator to grant this relationship.",
  },
  "directory.revokeEdge": {
    short: "Only administrators can revoke relationships directly.",
    long: "Ask an administrator to revoke this relationship.",
  },
};

export function getDenialCopy(policyId: string): DenialCopy {
  if (policyId in COPY) {
    return COPY[policyId as DirectoryPolicyId];
  }
  return {
    short: "You don't have permission for this action.",
    long: "Ask an administrator if you need access.",
  };
}
