import { progressReportFinalizeSchema } from "@iep/domain/forms";
import type { EmitAuditInput } from "@iep/data";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeIepVersion } from "./_shared/version-visible";

// Two-step gate: first click moves draft→finalized; second click
// (?deliver=true) moves finalized→delivered. The case manager gets a
// beat to print + review the PDF between them. Audit verb varies.

type ProgressFinalizeServices = Pick<Services, "db" | "audit" | "progressReports" | "rights">;

type ProgressFinalizeOutput = {
  iepVersionId: string;
  reportId: string;
  entryCount: number;
  emittedAction: "progress_report.finalized" | "progress_report.delivered";
  deliver: boolean;
  at: Date;
};

export const progressReportFinalizedMutation: MutationDefinition<
  typeof progressReportFinalizeSchema,
  ProgressFinalizeOutput,
  ProgressFinalizeServices
> = {
  name: "progress_report.finalized",
  schema: progressReportFinalizeSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertCanSeeIepVersion(tx, services, persona, input.iepVersionId);
    const report = await services.progressReports.getById(tx, input.reportId);
    if (!report) throw new Error("Report not found");
    if (report.iepVersionId !== input.iepVersionId) {
      throw new Error("Report does not belong to this IEP version.");
    }
    const entries = await services.progressReports.listEntries(tx, input.reportId);
    if (entries.length === 0) {
      throw new Error("Add at least one goal status before finalizing.");
    }

    const at = new Date();
    const deliver = input.deliver === true;
    let emittedAction: ProgressFinalizeOutput["emittedAction"];

    if (report.status === "draft" && !deliver) {
      await services.progressReports.update(tx, input.reportId, {
        status: "finalized",
        finalizedAt: at,
        finalizedByPersonId: persona.personId,
      });
      emittedAction = "progress_report.finalized";
    } else if (
      (report.status === "finalized" || report.status === "draft") &&
      deliver
    ) {
      const patch: Record<string, unknown> = {
        status: "delivered",
        deliveredAt: at,
      };
      if (report.status === "draft") {
        patch.finalizedAt = at;
        patch.finalizedByPersonId = persona.personId;
      }
      await services.progressReports.update(tx, input.reportId, patch);
      emittedAction = "progress_report.delivered";
    } else {
      throw new Error(`cannot finalize from status ${report.status}`);
    }
    return {
      iepVersionId: input.iepVersionId,
      reportId: input.reportId,
      entryCount: entries.length,
      emittedAction,
      deliver,
      at,
    };
  },

  audit: (output, _input, persona): EmitAuditInput[] => [
    output.emittedAction === "progress_report.finalized"
      ? {
          actorPersonId: persona.personId,
          action: "progress_report.finalized",
          resourceKind: "iep_version",
          resourceId: output.iepVersionId,
          aggregateKind: "iep_version",
          aggregateId: output.iepVersionId,
          metadata: {
            progressReportId: output.reportId,
            finalizedAt: output.at.toISOString(),
            entryCount: output.entryCount,
          },
        }
      : {
          actorPersonId: persona.personId,
          action: "progress_report.delivered",
          resourceKind: "iep_version",
          resourceId: output.iepVersionId,
          aggregateKind: "iep_version",
          aggregateId: output.iepVersionId,
          metadata: {
            progressReportId: output.reportId,
            deliveredAt: output.at.toISOString(),
          },
        },
  ],
};
