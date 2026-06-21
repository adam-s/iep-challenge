import { progressReportEnsureDraftSchema } from "@iep/domain/forms";
import type { Services } from "../composition";
import type { MutationDefinition } from "../types";
import { assertCanSeeIepVersion } from "./_shared/version-visible";

// Idempotent. Returns the existing draft for this version if one
// exists; otherwise creates a fresh one for the current calendar
// quarter. No audit emit (drafts are working state per decision-0008).

type ProgressDraftServices = Pick<Services, "db" | "audit" | "progressReports" | "rights">;

type ProgressDraftOutput = { reportId: string };

function currentQuarterWindow(now: Date): { windowStart: Date; windowEnd: Date } {
  const m = now.getUTCMonth();
  const qStartMonth = Math.floor(m / 3) * 3;
  const windowStart = new Date(
    Date.UTC(now.getUTCFullYear(), qStartMonth, 1, 0, 0, 0, 0),
  );
  const windowEnd = new Date(
    Date.UTC(now.getUTCFullYear(), qStartMonth + 3, 0, 23, 59, 59, 999),
  );
  return { windowStart, windowEnd };
}

export const progressReportDraftEnsuredMutation: MutationDefinition<
  typeof progressReportEnsureDraftSchema,
  ProgressDraftOutput,
  ProgressDraftServices
> = {
  name: "progress_report.draft_ensured",
  schema: progressReportEnsureDraftSchema,
  policy: ["case_manager", "administrator"],

  mutate: async (tx, services, input, persona) => {
    await assertCanSeeIepVersion(tx, services, persona, input.iepVersionId);
    const existing = await services.progressReports.getDraftForVersion(
      tx,
      input.iepVersionId,
    );
    if (existing) return { reportId: existing.id };
    const { windowStart, windowEnd } = currentQuarterWindow(new Date());
    const created = await services.progressReports.create(tx, {
      iepVersionId: input.iepVersionId,
      windowStart,
      windowEnd,
      status: "draft",
      draftedByPersonId: persona.personId,
    });
    return { reportId: created.id };
  },

  audit: () => [],
};
