// deadlinesView — the cross-caseload deadlines surface as a pure per-request
// selector (component-logic-separation.md). Resolves the viewer's visible
// matters, computes each matter's deadlines from its active IEP + resolved
// timelines, sorts, and buckets into overdue / this-week / this-month / later.
// DeadlinesView renders the buckets with no API access.

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { documentApiRef } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import type { PageRenderContext } from "@plugin/ui";
import {
  computeDeadlinesForMatter,
  iepConfigApiRef,
  type Deadline,
} from "@plugin/plugin-iep";

export interface DeadlinesCopy {
  readonly eyebrow: string;
  readonly title: string;
  readonly empty: string;
}

const PERSONA_COPY: Readonly<Record<string, DeadlinesCopy>> = {
  case_manager: { eyebrow: "Caseload", title: "Deadlines", empty: "No deadlines on your caseload." },
  special_ed_teacher: { eyebrow: "Your classroom", title: "Deadlines", empty: "No deadlines for the students you teach." },
  gen_ed_teacher: { eyebrow: "Your classroom", title: "Deadlines", empty: "No deadlines for the students you teach." },
  related_service_provider: { eyebrow: "Your students", title: "Deadlines", empty: "No deadlines for the students on your caseload." },
  family: { eyebrow: "Your students", title: "Upcoming dates", empty: "No upcoming dates right now." },
  student: { eyebrow: "Your record", title: "Upcoming dates", empty: "No upcoming dates right now." },
  evaluator: { eyebrow: "Evaluations", title: "Deadlines", empty: "No evaluation deadlines routed to you." },
  administrator: { eyebrow: "District", title: "Deadlines", empty: "No deadlines across the district." },
  auditor: { eyebrow: "Audit", title: "Deadlines", empty: "No deadlines on file." },
};
const FALLBACK_COPY: DeadlinesCopy = PERSONA_COPY["case_manager"]!;

export interface DeadlineRowVM {
  readonly deadline: Deadline;
  readonly matterTitle: string;
}

export interface DeadlinesVM {
  readonly copy: DeadlinesCopy;
  readonly isEmpty: boolean;
  readonly subtitle?: string;
  readonly overdue: readonly DeadlineRowVM[];
  readonly thisWeek: readonly DeadlineRowVM[];
  readonly thisMonth: readonly DeadlineRowVM[];
  readonly later: readonly DeadlineRowVM[];
}

export async function deadlinesView(
  ctx: PageRenderContext,
): Promise<DeadlinesVM> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  const copy = PERSONA_COPY[persona?.kind ?? ""] ?? FALLBACK_COPY;

  const matters = await ctx.getApi(matterApiRef);
  const allMatters = matters.listMatters().filter((m) => m.type === "student");

  const accessControl = await ctx.getApi(accessControlApiRef);
  const visible =
    persona === null || persona === undefined
      ? []
      : await accessControl.filterReadable(
          "matter.read",
          allMatters,
          { personId: persona.id, kind: persona.kind },
          (m) => ({ matterId: m.id }),
        );

  const iepConfig = await ctx.getApi(iepConfigApiRef);
  const docs = await ctx.getApi(documentApiRef);
  // ONE query for all visible matters' documents (was an O(matters) N+1).
  const docsByMatter = docs.listDocumentsForMatters(visible.map((m) => m.id));

  const rows: DeadlineRowVM[] = [];
  for (const matter of visible) {
    const activeIep = (docsByMatter.get(matter.id) ?? [])
      .filter((d) => d.type === "iep" && d.state === "finalized")
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
    const deadlines = computeDeadlinesForMatter({
      matter: { id: matter.id, title: matter.title, identifiers: matter.identifiers },
      activeIep,
      resolveTimelines: iepConfig.resolveTimeline,
    });
    for (const d of deadlines) rows.push({ deadline: d, matterTitle: matter.title });
  }
  rows.sort((a, b) => a.deadline.daysFromNow - b.deadline.daysFromNow);

  const overdue: DeadlineRowVM[] = [];
  const thisWeek: DeadlineRowVM[] = [];
  const thisMonth: DeadlineRowVM[] = [];
  const later: DeadlineRowVM[] = [];
  for (const r of rows) {
    const d = r.deadline.daysFromNow;
    if (d < 0) overdue.push(r);
    else if (d <= 7) thisWeek.push(r);
    else if (d <= 30) thisMonth.push(r);
    else later.push(r);
  }

  return {
    copy,
    isEmpty: rows.length === 0,
    ...(rows.length > 0
      ? {
          subtitle: `${rows.length} ${rows.length === 1 ? "deadline" : "deadlines"} across ${visible.length} ${visible.length === 1 ? "student" : "students"}`,
        }
      : {}),
    overdue,
    thisWeek,
    thisMonth,
    later,
  };
}
