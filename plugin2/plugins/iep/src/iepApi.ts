// IepApi — the domain API plugin-iep owns. Surface plugins
// (matter-workspace's composer + signature panel) talk to this; they
// MUST NOT know the §300.320 profile shape or signer-role copy.
//
// Why this lives here, not in matter-workspace: plugin-iep owns the
// IEP as an artifact. Its profile schema (concerns, vision, PLAAFP,
// goals, services, accommodations, placement, transition), its
// signer roles + the human-readable copy attached to each role —
// all of that is IEP business. Surfaces ask for the shape and the
// verbs; they don't reimplement them.

import type {
  Document,
  DocumentApi,
  SignaturePosture,
} from "@plugin/document";
import { profileBody } from "@plugin/document";
import type {
  IepAccommodation,
  IepGoal,
  IepProfile,
  IepService,
} from "./iepProfile.js";

export type { IepGoal, IepService, IepAccommodation };

// Display copy for the §300.321 signer roles. The renderer (the
// signature panel today) reads this; the signer composer of the
// future will too. Lives in plugin-iep because the role concept is
// IEP-specific. (Other doc types — PWN ack, consent grant — keep
// their own role copy in their own plugins.)
const SIGNER_ROLE_SPECS: Readonly<
  Record<string, { readonly label: string; readonly posture: string }>
> = {
  parent: {
    label: "Parent / guardian",
    posture:
      "By signing, you confirm you have read this IEP and consent to the plan above.",
  },
  student: {
    label: "Student",
    posture:
      "By signing, you confirm you have reviewed this IEP and discussed it with your team.",
  },
  lea_representative: {
    label: "LEA representative",
    posture:
      "By signing, you attest that the LEA has participated in the meeting and commits to providing the services described.",
  },
  special_ed_teacher: {
    label: "Special-ed teacher",
    posture:
      "By signing, you attest that you participated in developing this IEP and agree to implement the specialized instruction.",
  },
  gen_ed_teacher: {
    label: "Gen-ed teacher",
    posture:
      "By signing, you attest that you participated and will implement accommodations in the general-ed setting.",
  },
  evaluator: {
    label: "Evaluator",
    posture:
      "By signing, you attest that the evaluation data above accurately reflects your assessments.",
  },
  case_manager: {
    label: "Case manager",
    posture:
      "By signing, you confirm this IEP is ready to be issued to the team.",
  },
};

export interface IepApi {
  // Parse a document's profile blob into the typed IepProfile shape.
  // Always returns a valid profile — missing fields are absent /
  // empty-array; never throws.
  readonly parseProfile: (doc: Document) => IepProfile;

  // Overwrite the prose sections and/or the structured-array
  // sections (goals, services, accommodations) of an IEP. The
  // composer's primary verb.
  //
  // Each of `goals` / `services` / `accommodations`, when present,
  // replaces the entire array — callers send the post-edit state,
  // not a diff. The composer surface enforces this by serializing
  // every existing row id on each save.
  readonly updateSections: (input: {
    readonly documentId: string;
    readonly sections: {
      readonly concerns?: string;
      readonly vision?: string;
      readonly plaafp?: string;
      readonly progressMeasurement?: string;
      readonly placementSetting?: string;
    };
    readonly goals?: readonly IepGoal[];
    readonly services?: readonly IepService[];
    readonly accommodations?: readonly IepAccommodation[];
    // §300.320(b) transition planning (required for students at 16+).
    // Each array replaces the prior value; ageOfMajorityNoticeDate is
    // a one-time stamp.
    readonly transition?: {
      readonly postSecondaryGoals: readonly string[];
      readonly transitionServices: readonly string[];
      readonly coursesOfStudy?: readonly string[];
      readonly ageOfMajorityNoticeDate?: string;
    };
  }) => void;

  // Mark a signer slot signed. The policy layer
  // (iep.signAsRole) gates whether the actor may sign; this verb
  // assumes that gate has fired. Posture is §300.321 mandatory —
  // every new sign captures whether the signer agrees, agrees
  // with exceptions, or disagrees.
  readonly signAsRole: (input: {
    readonly documentId: string;
    readonly role: string;
    readonly partyId: string;
    readonly posture: SignaturePosture;
    readonly at?: string;
  }) => void;

  // Human-readable label + posture text for a §300.321 signer role.
  // The signature panel renders both; never hard-code copy at the
  // call site.
  readonly signerRoleSpec: (
    role: string,
  ) => { readonly label: string; readonly posture: string };
}

export function makeIepApi(documents: DocumentApi): IepApi {
  return {
    parseProfile(doc) {
      return parseIepProfileFromDocument(doc);
    },

    updateSections(input) {
      const doc = documents.getDocument(input.documentId);
      if (doc === undefined || doc.type !== "iep") {
        throw new Error(
          `iep.updateSections: document "${input.documentId}" is not an IEP`,
        );
      }
      const priorProfile = (doc.profile ?? {}) as Record<string, unknown>;
      const priorBody = (priorProfile["body"] ?? {}) as Record<string, unknown>;
      const nextBody: Record<string, unknown> = { ...priorBody };
      const s = input.sections;
      if (s.concerns !== undefined) nextBody["concerns"] = s.concerns;
      if (s.vision !== undefined) nextBody["vision"] = s.vision;
      if (s.plaafp !== undefined) nextBody["plaafp"] = s.plaafp;
      if (s.progressMeasurement !== undefined) {
        nextBody["progressMeasurement"] = s.progressMeasurement;
      }
      if (s.placementSetting !== undefined) {
        const priorPlacement = (priorBody["placement"] ?? {}) as Record<
          string,
          unknown
        >;
        nextBody["placement"] = {
          ...priorPlacement,
          setting: s.placementSetting,
        };
      }
      if (input.goals !== undefined) {
        nextBody["annualGoals"] = input.goals;
      }
      if (input.services !== undefined) {
        nextBody["services"] = input.services;
      }
      if (input.accommodations !== undefined) {
        nextBody["accommodations"] = input.accommodations;
      }
      if (input.transition !== undefined) {
        nextBody["transition"] = input.transition;
      }
      const next = { ...priorProfile, body: nextBody };
      documents.updateDocumentProfile(input.documentId, next);
    },

    signAsRole(input) {
      const doc = documents.getDocument(input.documentId);
      if (doc === undefined || doc.type !== "iep") {
        throw new Error(
          `iep.signAsRole: document "${input.documentId}" is not an IEP`,
        );
      }
      documents.signDocument({
        documentId: input.documentId,
        partyId: input.partyId,
        role: input.role,
        posture: input.posture,
        at: input.at ?? new Date().toISOString(),
      });
    },

    signerRoleSpec(role) {
      const spec = SIGNER_ROLE_SPECS[role];
      if (spec !== undefined) return spec;
      // Unknown role — fall back to the role id so the UI doesn't
      // render `undefined`. A future iteration should make this an
      // error in dev to surface missing role specs early.
      return {
        label: role,
        posture: "By signing, you commit to the IEP above.",
      };
    },
  };
}

function parseIepProfileFromDocument(doc: Document): IepProfile {
  const raw = profileBody<Record<string, unknown>>(doc);
  const annualGoals = Array.isArray(raw["annualGoals"])
    ? (raw["annualGoals"] as readonly IepGoal[])
    : [];
  const services = Array.isArray(raw["services"])
    ? (raw["services"] as readonly IepService[])
    : [];
  const accommodations = Array.isArray(raw["accommodations"])
    ? (raw["accommodations"] as readonly IepAccommodation[])
    : [];
  return {
    ...(typeof raw["concerns"] === "string"
      ? { concerns: raw["concerns"] }
      : {}),
    ...(typeof raw["vision"] === "string" ? { vision: raw["vision"] } : {}),
    ...(typeof raw["plaafp"] === "string" ? { plaafp: raw["plaafp"] } : {}),
    annualGoals,
    services,
    accommodations,
    ...placementFrom(raw),
    ...(typeof raw["progressMeasurement"] === "string"
      ? { progressMeasurement: raw["progressMeasurement"] }
      : {}),
  };
}

function placementFrom(
  raw: Record<string, unknown>,
): { readonly placement?: { readonly setting: string } } {
  const p = raw["placement"];
  if (typeof p !== "object" || p === null) return {};
  const setting = (p as Record<string, unknown>)["setting"];
  if (typeof setting !== "string") return {};
  return { placement: { setting } };
}
