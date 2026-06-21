import { progressReportUpdateNarrativeSchema } from "@iep/domain/forms";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeIepVersion } from "./_shared/version-visible";

type ProgressNarrativeServices = Pick<Services, "db" | "audit" | "progressReports" | "rights">;
type ProgressNarrativeOutput = { iepVersionId: string; reportId: string };

export const progressReportNarrativeUpdatedMutation: MutationDefinition<
  typeof progressReportUpdateNarrativeSchema,
  ProgressNarrativeOutput,
  ProgressNarrativeServices
> = {
  name: "progress_report.narrative_updated",
  schema: progressReportUpdateNarrativeSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertCanSeeIepVersion(tx, services, persona, input.iepVersionId);
    const report = await services.progressReports.getById(tx, input.reportId);
    if (!report) throw new Error("Report not found");
    if (report.status !== "draft") {
      throw new Error(`Report is ${report.status} — narrative is read-only.`);
    }
    if (report.iepVersionId !== input.iepVersionId) {
      throw new Error("Report does not belong to this IEP version.");
    }
    await services.progressReports.update(tx, input.reportId, {
      narrative: input.narrative || null,
    });
    return { iepVersionId: input.iepVersionId, reportId: input.reportId };
  },

  audit: () => [],
};
