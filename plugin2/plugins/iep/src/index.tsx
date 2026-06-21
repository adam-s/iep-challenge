// plugin-iep — the IEP DOCUMENT type plugin.
//
// This plugin owns the IEP as an ARTIFACT:
//   - the §300.320 profile schema (PLAAFP, goals, services, ...)
//   - the body renderer
//   - the federal-floor timelines config (consumed by the deadlines
//     abstraction; lives here because timelines are IEP-cycle facts)
//   - the IEP verbs (updateSections, signAsRole, openSigning) + policies
//   - the §300.321 signer-role copy (label + posture)
//
// The IEP WORKFLOW (proposed → notice → meeting → reconciled →
// adjourned_recording → active → superseded) lives in plugins/iep-meeting
// on top of @plugin/workflow. Signatures are collected here on the IEP
// body (iep.signAsRole + iep.openSigning provisioning). The amendment
// flow lives in plugins/amendment.
import { definePlugin } from "@plugin/core";
import {
  documentApiRef,
  documentRendererExtensionPoint,
  documentTypeExtensionPoint,
  type DocumentApi,
  type DocumentTypeDefinition,
} from "@plugin/document";
import { workflowApiRef } from "@plugin/workflow";
import {
  iepSection,
  FEDERAL_TIMELINE_FALLBACK,
  type IepConfig,
  type IepTimeline,
} from "./configSchema.js";
import { resolveTimelinesFromConfig } from "./deadlines.js";
import { iepApiRef, iepConfigApiRef } from "./apiRefs.js";
import { renderIepBody } from "./IepRenderer.js";
import { makeIepApi } from "./iepApi.js";
import { bindIepApi } from "./binding.js";
import {
  updateSectionsAction,
  signAsRoleAction,
  openSigningAction,
} from "./actions.js";
export { isIepEditable, isIepSignable } from "./lifecycle.js";

const IEP_TYPE: DocumentTypeDefinition = {
  id: "iep",
  label: "Individualized Education Program",
  classification: "A_legal",
};

const iepPlugin = definePlugin({
  id: "iep",
  version: "0.0.0",
  consumes: [documentApiRef, workflowApiRef],
  contributes: {
    contributesTo: [documentTypeExtensionPoint, documentRendererExtensionPoint],
    apiRefs: [iepConfigApiRef, iepApiRef],
    sections: { iep: iepSection },
    accessControl: {
      policies: [
        // Edit gate. Administrators bypass on role. Case managers
        // need an active CASE_MANAGES edge to the IEP's matter.
        {
          id: "iep.updateSections",
          floor: true,
          requires: {
            any: [
              { role: "administrator" },
              {
                all: [
                  { role: "case_manager" },
                  {
                    edge: {
                      predicate: "directory.CASE_MANAGES",
                      subject: "$persona.id",
                      object: "$target.matterId",
                    },
                  },
                ],
              },
            ],
          },
        },
        // Sign-as-role gate. The signer's partyId MUST match the
        // active persona, and their persona kind MUST be the one
        // §300.321 names for the role they're claiming. Combined in
        // a single policy so signing is one declarative rule.
        {
          id: "iep.signAsRole",
          floor: true,
          requires: {
            all: [
              {
                equals: {
                  left: "$target.partyId",
                  right: "$persona.id",
                },
              },
              {
                any: [
                  {
                    all: [
                      { role: "family" },
                      {
                        equals: {
                          left: "$target.role",
                          right: "parent",
                        },
                      },
                    ],
                  },
                  {
                    all: [
                      { role: "student" },
                      {
                        equals: {
                          left: "$target.role",
                          right: "student",
                        },
                      },
                    ],
                  },
                  {
                    all: [
                      { role: "administrator" },
                      {
                        equals: {
                          left: "$target.role",
                          right: "lea_representative",
                        },
                      },
                    ],
                  },
                  {
                    all: [
                      { role: "special_ed_teacher" },
                      {
                        equals: {
                          left: "$target.role",
                          right: "special_ed_teacher",
                        },
                      },
                    ],
                  },
                  {
                    all: [
                      { role: "gen_ed_teacher" },
                      {
                        equals: {
                          left: "$target.role",
                          right: "gen_ed_teacher",
                        },
                      },
                    ],
                  },
                  {
                    all: [
                      { role: "evaluator" },
                      {
                        equals: {
                          left: "$target.role",
                          right: "evaluator",
                        },
                      },
                    ],
                  },
                  {
                    all: [
                      { role: "case_manager" },
                      {
                        equals: {
                          left: "$target.role",
                          right: "case_manager",
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
      ],
    },
    serverActions: {
      updateSections: updateSectionsAction,
      signAsRole: signAsRoleAction,
      openSigning: openSigningAction,
    },
    auditEmitters: ["iep.sectionsUpdated", "iep.signed"],
  },
  activate(ctx) {
    ctx.extensionPoints.contribute(documentTypeExtensionPoint, IEP_TYPE);
    ctx.extensionPoints.contribute(documentRendererExtensionPoint, {
      typeId: "iep",
      renderBody: renderIepBody,
    });

    const configured = (() => {
      try {
        const value = ctx.config.get<IepConfig | undefined>("iep");
        if (value === undefined) return undefined;
        if (!Array.isArray(value.timelines) || value.timelines.length === 0) {
          return undefined;
        }
        return value.timelines as readonly IepTimeline[];
      } catch {
        return undefined;
      }
    })();
    const timelines = configured ?? FEDERAL_TIMELINE_FALLBACK;
    const resolve = resolveTimelinesFromConfig(timelines);
    ctx.api.register(iepConfigApiRef, {
      resolveTimeline: resolve,
      listTimelines: () => timelines,
    });

    const documents = ctx.api.get(documentApiRef) as DocumentApi;
    const iepApi = makeIepApi(documents);
    ctx.api.register(iepApiRef, iepApi);
    bindIepApi(iepApi);

    ctx.logger.info(
      `iep: document type + body renderer + 3 actions (updateSections, signAsRole, openSigning) + 2 policies + ${String(timelines.length)} timelines (${configured !== undefined ? "config" : "fallback"})`,
    );
  },
});

export default iepPlugin;

// Public surface: the document-type concerns only.
export {
  type IepProfile,
  type IepGoal,
  type IepService,
  type IepAccommodation,
  FEDERAL_REQUIRED_SIGNERS,
  FEDERAL_CONDITIONAL_SIGNERS,
} from "./iepProfile.js";
export { renderIepBody } from "./IepRenderer.js";
export { iepApiRef, iepConfigApiRef, type IepConfigApi } from "./apiRefs.js";
export type { IepApi } from "./iepApi.js";
export {
  computeDeadlinesForMatter,
  computeStopgapEndsAt,
  daysUntil,
  formatDeadlineCountdown,
  formatStopgapBanner,
  resolveTimelinesFromConfig,
  type Deadline,
  type DeadlineTone,
  type ResolveTimelines,
} from "./deadlines.js";
export {
  iepSection,
  iepTimeline,
  TIMELINE_ANNUAL_REVIEW,
  TIMELINE_INITIAL_EVALUATION,
  TIMELINE_MEETING_NOTICE,
  TIMELINE_PWN_RESPONSE,
  TIMELINE_TRANSFER_IN_STOPGAP,
  TIMELINE_TRIENNIAL_REEVALUATION,
  type IepConfig,
  type IepTimeline,
} from "./configSchema.js";
