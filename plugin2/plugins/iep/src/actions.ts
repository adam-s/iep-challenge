// IEP server actions — declared the canonical way via
// defineServerAction so the framework's ServerActionRegistry is the
// sole dispatch point. Each action's `policy` ref is enforced
// automatically between normalize and handler.
//
// The action handlers delegate to the IepApi bound on activate
// (see ./binding.ts) — a plugin cannot consume its own apiRef as a
// server-action dep (self-loop in the activation-order graph).

import { defineServerAction } from "@plugin/core";
import { documentApiRef } from "@plugin/document";
import { workflowApiRef, type ParticipantRecord } from "@plugin/workflow";
import { getBoundIepApi } from "./binding.js";
import {
  isArdInSigningState,
  isIepEditable,
  isIepSignable,
} from "./lifecycle.js";

const IEP_WORKFLOW_DEPS = { workflows: workflowApiRef } as const;
const IEP_SIGN_DEPS = {
  workflows: workflowApiRef,
  docs: documentApiRef,
} as const;

export interface UpdateSectionsInputGoal {
  readonly id: string;
  readonly text: string;
  readonly baseline?: string;
  readonly target?: string;
  readonly measurementCadence?: string;
  readonly standardAlignment?: string;
}

export interface UpdateSectionsInputService {
  readonly id: string;
  readonly type: string;
  readonly minutesPerWeek?: number;
  readonly frequency?: string;
  readonly location?: string;
  readonly providerRole?: string;
  readonly startDate?: string;
  readonly endDate?: string;
}

export interface UpdateSectionsInputAccommodation {
  readonly id: string;
  readonly text: string;
  readonly scope?: string;
  readonly rationale?: string;
}

export interface UpdateSectionsInputTransition {
  readonly postSecondaryGoals: readonly string[];
  readonly transitionServices: readonly string[];
  readonly coursesOfStudy?: readonly string[];
  readonly ageOfMajorityNoticeDate?: string;
}

export interface UpdateSectionsInput {
  readonly documentId: string;
  readonly matterId: string;
  readonly concerns?: string;
  readonly vision?: string;
  readonly plaafp?: string;
  readonly progressMeasurement?: string;
  readonly placementSetting?: string;
  readonly goals?: readonly UpdateSectionsInputGoal[];
  readonly services?: readonly UpdateSectionsInputService[];
  readonly accommodations?: readonly UpdateSectionsInputAccommodation[];
  readonly transition?: UpdateSectionsInputTransition;
}

function asObject(raw: unknown, name: string): Record<string, unknown> {
  if (raw === null || typeof raw !== "object") {
    throw new Error(`${name}: input must be an object`);
  }
  return raw as Record<string, unknown>;
}

function requireString(value: unknown, name: string, ctx: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${ctx}: ${name} is required (string)`);
  }
  return value;
}

function optionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value;
}

function requireArray(raw: unknown, name: string): readonly unknown[] {
  if (!Array.isArray(raw)) {
    throw new Error(`iep.updateSections: ${name} must be an array`);
  }
  return raw;
}

function requireObject(
  entry: unknown,
  name: string,
  idx: number,
): Record<string, unknown> {
  if (entry === null || typeof entry !== "object") {
    throw new Error(
      `iep.updateSections: ${name}[${String(idx)}] must be an object`,
    );
  }
  return entry as Record<string, unknown>;
}

function requireRowField(
  obj: Record<string, unknown>,
  field: string,
  name: string,
  idx: number,
): string {
  const v = obj[field];
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(
      `iep.updateSections: ${name}[${String(idx)}].${field} required`,
    );
  }
  return v;
}

function optStringField(
  obj: Record<string, unknown>,
  field: string,
): Record<string, string> {
  const v = obj[field];
  return typeof v === "string" ? { [field]: v } : {};
}

function optNumberField(
  obj: Record<string, unknown>,
  field: string,
): Record<string, number> {
  const v = obj[field];
  if (typeof v === "number" && Number.isFinite(v)) return { [field]: v };
  if (typeof v === "string" && v.length > 0) {
    const n = Number(v);
    if (Number.isFinite(n)) return { [field]: n };
  }
  return {};
}

function parseGoals(raw: unknown): readonly UpdateSectionsInputGoal[] {
  return requireArray(raw, "goals").map((entry, idx) => {
    const g = requireObject(entry, "goals", idx);
    return {
      id: requireRowField(g, "id", "goals", idx),
      text: requireRowField(g, "text", "goals", idx),
      ...optStringField(g, "baseline"),
      ...optStringField(g, "target"),
      ...optStringField(g, "measurementCadence"),
      ...optStringField(g, "standardAlignment"),
    };
  });
}

function parseServices(raw: unknown): readonly UpdateSectionsInputService[] {
  return requireArray(raw, "services").map((entry, idx) => {
    const s = requireObject(entry, "services", idx);
    return {
      id: requireRowField(s, "id", "services", idx),
      type: requireRowField(s, "type", "services", idx),
      ...optNumberField(s, "minutesPerWeek"),
      ...optStringField(s, "frequency"),
      ...optStringField(s, "location"),
      ...optStringField(s, "providerRole"),
      ...optStringField(s, "startDate"),
      ...optStringField(s, "endDate"),
    };
  });
}

function parseAccommodations(
  raw: unknown,
): readonly UpdateSectionsInputAccommodation[] {
  return requireArray(raw, "accommodations").map((entry, idx) => {
    const a = requireObject(entry, "accommodations", idx);
    return {
      id: requireRowField(a, "id", "accommodations", idx),
      text: requireRowField(a, "text", "accommodations", idx),
      ...optStringField(a, "scope"),
      ...optStringField(a, "rationale"),
    };
  });
}

function parseStringArray(raw: unknown, name: string): readonly string[] {
  return requireArray(raw, name).map((v, idx) => {
    if (typeof v !== "string") {
      throw new Error(
        `iep.updateSections: ${name}[${String(idx)}] must be a string`,
      );
    }
    return v;
  });
}

function parseTransition(raw: unknown): UpdateSectionsInputTransition {
  if (raw === null || typeof raw !== "object") {
    throw new Error("iep.updateSections: transition must be an object");
  }
  const t = raw as Record<string, unknown>;
  return {
    postSecondaryGoals: Array.isArray(t["postSecondaryGoals"])
      ? parseStringArray(t["postSecondaryGoals"], "transition.postSecondaryGoals")
      : [],
    transitionServices: Array.isArray(t["transitionServices"])
      ? parseStringArray(t["transitionServices"], "transition.transitionServices")
      : [],
    ...(Array.isArray(t["coursesOfStudy"])
      ? {
          coursesOfStudy: parseStringArray(
            t["coursesOfStudy"],
            "transition.coursesOfStudy",
          ),
        }
      : {}),
    ...(typeof t["ageOfMajorityNoticeDate"] === "string"
      ? { ageOfMajorityNoticeDate: t["ageOfMajorityNoticeDate"] }
      : {}),
  };
}

export const updateSectionsAction = defineServerAction<
  UpdateSectionsInput,
  { readonly documentId: string },
  typeof IEP_WORKFLOW_DEPS
>({
  name: "updateSections",
  policy: "iep.updateSections",
  targetShape: { documentId: "string", matterId: "string" },
  deps: IEP_WORKFLOW_DEPS,
  validateInput(raw) {
    const r = asObject(raw, "iep.updateSections");
    return {
      documentId: requireString(
        r["documentId"],
        "documentId",
        "iep.updateSections",
      ),
      matterId: requireString(
        r["matterId"],
        "matterId",
        "iep.updateSections",
      ),
      ...(optionalString(r["concerns"]) !== undefined
        ? { concerns: optionalString(r["concerns"]) }
        : {}),
      ...(optionalString(r["vision"]) !== undefined
        ? { vision: optionalString(r["vision"]) }
        : {}),
      ...(optionalString(r["plaafp"]) !== undefined
        ? { plaafp: optionalString(r["plaafp"]) }
        : {}),
      ...(optionalString(r["progressMeasurement"]) !== undefined
        ? { progressMeasurement: optionalString(r["progressMeasurement"]) }
        : {}),
      ...(optionalString(r["placementSetting"]) !== undefined
        ? { placementSetting: optionalString(r["placementSetting"]) }
        : {}),
      ...(Array.isArray(r["goals"])
        ? { goals: parseGoals(r["goals"]) }
        : {}),
      ...(Array.isArray(r["services"])
        ? { services: parseServices(r["services"]) }
        : {}),
      ...(Array.isArray(r["accommodations"])
        ? { accommodations: parseAccommodations(r["accommodations"]) }
        : {}),
      ...(r["transition"] !== undefined
        ? { transition: parseTransition(r["transition"]) }
        : {}),
    } as UpdateSectionsInput;
  },
  async handler(input, ctx) {
    // Lifecycle gate: in-place edits are only allowed while the
    // matter's ARD is still drafting. After adjourned_recording /
    // active / superseded, body changes go through amendment.
    if (!isIepEditable(ctx.deps.workflows, input.matterId)) {
      throw new Error(
        "iep.updateSections: this IEP is no longer in a draft state. File an amendment to propose changes.",
      );
    }
    const iep = getBoundIepApi();
    iep.updateSections({
      documentId: input.documentId,
      sections: {
        ...(input.concerns !== undefined ? { concerns: input.concerns } : {}),
        ...(input.vision !== undefined ? { vision: input.vision } : {}),
        ...(input.plaafp !== undefined ? { plaafp: input.plaafp } : {}),
        ...(input.progressMeasurement !== undefined
          ? { progressMeasurement: input.progressMeasurement }
          : {}),
        ...(input.placementSetting !== undefined
          ? { placementSetting: input.placementSetting }
          : {}),
      },
      ...(input.goals !== undefined ? { goals: input.goals } : {}),
      ...(input.services !== undefined ? { services: input.services } : {}),
      ...(input.accommodations !== undefined
        ? { accommodations: input.accommodations }
        : {}),
      ...(input.transition !== undefined
        ? { transition: input.transition }
        : {}),
    });
    return { documentId: input.documentId };
  },
});

export interface SignAsRoleInput {
  readonly documentId: string;
  readonly matterId: string;
  readonly role: string;
  readonly partyId: string;
  readonly posture: "agree" | "agree_with_exceptions" | "disagree";
}

export const signAsRoleAction = defineServerAction<
  SignAsRoleInput,
  { readonly documentId: string; readonly role: string },
  typeof IEP_SIGN_DEPS
>({
  name: "signAsRole",
  policy: "iep.signAsRole",
  targetShape: {
    documentId: "string",
    matterId: "string",
    role: "string",
    partyId: "string",
  },
  deps: IEP_SIGN_DEPS,
  validateInput(raw) {
    const r = asObject(raw, "iep.signAsRole");
    const posture = r["posture"];
    if (
      posture !== "agree" &&
      posture !== "agree_with_exceptions" &&
      posture !== "disagree"
    ) {
      throw new Error(
        "iep.signAsRole: posture must be agree / agree_with_exceptions / disagree",
      );
    }
    return {
      documentId: requireString(
        r["documentId"],
        "documentId",
        "iep.signAsRole",
      ),
      matterId: requireString(r["matterId"], "matterId", "iep.signAsRole"),
      role: requireString(r["role"], "role", "iep.signAsRole"),
      partyId: requireString(r["partyId"], "partyId", "iep.signAsRole"),
      posture,
    };
  },
  async handler(input, ctx) {
    // Lifecycle gate: only sign once the team has adjourned to
    // signature collection. Before that signatures land on an
    // unfinished body; after `active` the IEP is in force and new
    // signatures don't apply.
    if (!isIepSignable(ctx.deps.workflows, input.matterId)) {
      throw new Error(
        "iep.signAsRole: this IEP is not currently collecting signatures.",
      );
    }
    const iep = getBoundIepApi();
    iep.signAsRole({
      documentId: input.documentId,
      role: input.role,
      posture: input.posture,
      partyId: input.partyId,
    });
    // Auto-advance the ARD when this was the last signature. The
    // signaturesComplete action is open-policy specifically for
    // sibling-plugin dispatch like this — no UI button needed and
    // no manual case-manager step to remember.
    const sigs = ctx.deps.docs.listSignaturesForDocument(input.documentId);
    const allSigned =
      sigs.length > 0 && sigs.every((s) => s.signedAt !== null);
    if (allSigned) {
      const ard = ctx.deps.workflows
        .listWorkflowsForMatter(input.matterId)
        .find(
          (w) =>
            (w.type === "ard" || w.type === "annual_review") &&
            w.state === "adjourned_recording",
        );
      if (ard !== undefined) {
        await ctx.actions.run("iep-meeting.signaturesComplete", {
          workflowId: ard.id,
        });
      }
    }
    return { documentId: input.documentId, role: input.role };
  },
});

export interface OpenSigningInput {
  readonly matterId: string;
  // The ARD that just adjourned to signature collection. Authoritative:
  // signatures are provisioned from THIS workflow's participants. A matter
  // can hold several ARDs over time (a prior active one, an amendment-
  // routed one), so re-finding "an ARD on the matter" by type would pick
  // an arbitrary row (listWorkflowsForMatter has no ORDER BY) and provision
  // from the wrong — or an empty — participant set.
  readonly workflowId: string;
}

// Provision the signature requirements on the matter's IEP doc when
// the ARD adjourns to signature collection. The signers are the IEP
// team members who attended the meeting (§300.321) — one requirement
// per ARD participant. Once provisioned, IepSignaturePanel renders a
// row per signer and iep.signAsRole commits each posture on the IEP
// body; the last signature auto-fires iep-meeting.signaturesComplete.
//
// Open policy: this is a sibling dispatch from
// iep-meeting.signAgreement (reconciled → adjourned_recording), not a
// user-facing verb. The user-facing binding (signing) is gated by the
// iep.signAsRole policy per row.
export const openSigningAction = defineServerAction<
  OpenSigningInput,
  { readonly documentId: string | null; readonly provisioned: number },
  typeof IEP_SIGN_DEPS
>({
  name: "openSigning",
  policy: {
    kind: "open",
    reason: "fired by sibling iep-meeting.signAgreement",
  },
  targetShape: { matterId: "string" },
  deps: IEP_SIGN_DEPS,
  validateInput(raw) {
    const r = asObject(raw, "iep.openSigning");
    return {
      matterId: requireString(r["matterId"], "matterId", "iep.openSigning"),
      workflowId: requireString(
        r["workflowId"],
        "workflowId",
        "iep.openSigning",
      ),
    };
  },
  async handler(input, ctx) {
    // The IEP being signed is the matter's current IEP — newest wins when
    // a prior finalized IEP and a fresh draft coexist (deterministic, not
    // an arbitrary .find). Mirrors how pwn.object resolves the active IEP.
    const iepDoc = ctx.deps.docs
      .listDocumentsForMatter(input.matterId)
      .filter((d) => d.type === "iep")
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
    if (iepDoc === undefined) {
      return { documentId: null, provisioned: 0 };
    }
    // Provision from the EXACT ARD that adjourned (threaded through from
    // signAgreement), not an arbitrary ARD re-found by type. This action is
    // open-policy by design — it is a sibling dispatch from
    // iep-meeting.signAgreement, not a user verb (per-row signing is gated
    // by iep.signAsRole). Since there is no runtime signal distinguishing a
    // sibling dispatch from a direct call, bound it with PRECONDITIONS
    // instead of caller identity: the workflow must exist, belong to this
    // matter, AND be in the signature-collection state. So even if the
    // action became client-reachable, it could only (idempotently) provision
    // the real roster of an ARD that has genuinely adjourned to signing.
    const ard = ctx.deps.workflows.getWorkflow(input.workflowId);
    if (
      ard === undefined ||
      ard.matterId !== input.matterId ||
      !isArdInSigningState(ard.state)
    ) {
      return { documentId: iepDoc.id, provisioned: 0 };
    }
    const participants = ard.participants as readonly ParticipantRecord[];
    // Idempotent: skip slots that already exist so re-opening signing
    // (or a re-fired sibling dispatch) never duplicates a row.
    const existing = new Set(
      ctx.deps.docs.listSignaturesForDocument(iepDoc.id).map((s) => s.id),
    );
    let provisioned = 0;
    for (const p of participants) {
      const id = `${iepDoc.id}-${p.personId}-${p.requiredRole}`;
      if (existing.has(id)) continue;
      ctx.deps.docs.createSignatureRequirement({
        documentId: iepDoc.id,
        partyId: p.personId,
        role: p.requiredRole,
      });
      provisioned += 1;
    }
    return { documentId: iepDoc.id, provisioned };
  },
});
