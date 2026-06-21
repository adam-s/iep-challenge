import { progressReportSaveEntrySchema } from "@iep/domain/forms";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeIepVersion } from "./_shared/version-visible";

type ProgressEntryServices = Pick<Services, "db" | "audit" | "progressReports" | "rights">;
type ProgressEntryOutput = { iepVersionId: string; reportId: string };

export const progressReportEntrySavedMutation: MutationDefinition<
  typeof progressReportSaveEntrySchema,
  ProgressEntryOutput,
  ProgressEntryServices
> = {
  name: "progress_report.entry_saved",
  schema: progressReportSaveEntrySchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertCanSeeIepVersion(tx, services, persona, input.iepVersionId);
    const report = await services.progressReports.getById(tx, input.reportId);
    if (!report) throw new Error("Report not found");
    if (report.status !== "draft") {
      throw new Error(`Report is ${report.status} — can't edit entries.`);
    }
    if (report.iepVersionId !== input.iepVersionId) {
      throw new Error("Report does not belong to this IEP version.");
    }
    await services.progressReports.upsertEntry(tx, {
      progressReportId: input.reportId,
      goalId: input.goalId,
      status: input.status,
      narrative: input.narrative ?? null,
      decidedByPersonId: persona.personId,
    });
    return { iepVersionId: input.iepVersionId, reportId: input.reportId };
  },

  audit: () => [],
};
