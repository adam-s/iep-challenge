// matterListView — the home matter-list landing's business logic + non-UI
// state as a pure per-request selector (component-logic-separation.md).
// Resolves the viewer's visible matters, filters/sorts, computes per-matter
// deadlines + the "waiting on you" triage block + the admin KPI rollup, and
// returns a render-ready VM. MatterListView renders it with no API access.

import { accessControlApiRef, identityApiRef } from "@plugin/core";
import { documentApiRef } from "@plugin/document";
import { matterApiRef } from "@plugin/matter";
import { workflowApiRef } from "@plugin/workflow";
import {
  applyQueryFilter,
  applySort,
  formatFilteredCount,
  type Comparator,
  type PageRenderContext,
} from "@plugin/ui";
import {
  computeDeadlinesForMatter,
  iepConfigApiRef,
  type Deadline,
} from "@plugin/plugin-iep";
import { listMatters, type MatterIdentity } from "./mockData.js";
import { FINAL_STATES, LIFECYCLE_SPECS } from "./lifecycle/specs.js";
import { isViewerActor } from "./lifecycle/teamMembership.js";

export interface PersonaHeader {
  readonly eyebrow: string;
  readonly title: string;
  readonly empty: string;
}

const PERSONA_HEADER: Readonly<Record<string, PersonaHeader>> = {
  case_manager: { eyebrow: "Caseload", title: "Matters", empty: "No students are assigned to your caseload yet." },
  special_ed_teacher: { eyebrow: "Your classroom", title: "Students", empty: "No students are assigned to you yet." },
  gen_ed_teacher: { eyebrow: "Your classroom", title: "Students", empty: "No students are assigned to you yet." },
  related_service_provider: { eyebrow: "Your caseload", title: "Students", empty: "No students are assigned to your caseload yet." },
  evaluator: {
    eyebrow: "Evaluations",
    title: "Students",
    empty:
      "No evaluations are routed to you yet. A case manager refers a student here when an evaluation or reevaluation is needed.",
  },
  family: {
    eyebrow: "Family",
    title: "Your students",
    empty:
      "No students are linked to your account yet. The school will link them when they set up your child's plan.",
  },
  student: { eyebrow: "Your record", title: "You", empty: "Your record isn't set up yet." },
  administrator: { eyebrow: "District", title: "All matters", empty: "No matters yet." },
  auditor: { eyebrow: "District", title: "All matters", empty: "No matters yet." },
};
const FALLBACK_HEADER: PersonaHeader = PERSONA_HEADER["case_manager"]!;

function readTransferIn(
  identifiers: Readonly<Record<string, unknown>>,
): MatterIdentity["transferIn"] {
  const raw = identifiers["transferIn"];
  if (raw === undefined || raw === null || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const priorDistrict = o["priorDistrict"];
  const priorIepDate = o["priorIepDate"];
  const receivedAt = o["receivedAt"];
  const stopgapEndsAt = o["stopgapEndsAt"];
  if (
    typeof priorDistrict !== "string" ||
    typeof priorIepDate !== "string" ||
    typeof receivedAt !== "string" ||
    typeof stopgapEndsAt !== "string"
  ) {
    return undefined;
  }
  return { priorDistrict, priorIepDate, receivedAt, stopgapEndsAt };
}

function synthesizeMatter(
  id: string,
  title: string,
  identifiers: Readonly<Record<string, unknown>> = {},
): MatterIdentity {
  const transferIn = readTransferIn(identifiers);
  return {
    id,
    type: "student",
    title,
    grade: "—",
    school: "—",
    summary:
      transferIn !== undefined
        ? `Transferred from ${transferIn.priorDistrict}; providing comparable services through ${transferIn.stopgapEndsAt}.`
        : "",
    status: [],
    partyIds: [],
    importantDates: [],
    documentIds: [],
    ...(transferIn !== undefined ? { transferIn } : {}),
  };
}

// Earliest live dueAt across a matter's deadlines (overdue floats up;
// >1yr-overdue ignored). Mirrors the urgency comparator so the row pill and
// the sort order agree.
export function pickNextDeadline(deadlines: readonly Deadline[]): Deadline | null {
  let best: Deadline | null = null;
  let bestT = Number.POSITIVE_INFINITY;
  for (const d of deadlines) {
    if (d.daysFromNow < -365) continue;
    const t = Date.parse(d.dueAt);
    if (Number.isFinite(t) && t < bestT) {
      bestT = t;
      best = d;
    }
  }
  return best;
}

const URGENCY_SORT = "urgency";
const TITLE_SORT = "title-asc";
// Family/student → alphabetical (a small, scannable list); everyone else →
// urgency (they came to triage). Explicit ?sort= still wins.
function defaultSortFor(kind: string): string {
  return kind === "family" || kind === "student" ? TITLE_SORT : URGENCY_SORT;
}

function buildMatterComparators(
  deadlinesByMatter: ReadonlyMap<string, readonly Deadline[]>,
): Readonly<Record<string, Comparator<MatterIdentity>>> {
  const urgencyKey = (m: MatterIdentity): number => {
    let min = Number.POSITIVE_INFINITY;
    for (const d of deadlinesByMatter.get(m.id) ?? []) {
      if (d.daysFromNow < -365) continue;
      const t = Date.parse(d.dueAt);
      if (Number.isFinite(t) && t < min) min = t;
    }
    return min;
  };
  return {
    urgency: (a, b) => {
      const ak = urgencyKey(a);
      const bk = urgencyKey(b);
      return ak !== bk ? ak - bk : a.title.localeCompare(b.title);
    },
    "title-asc": (a, b) => a.title.localeCompare(b.title),
    "title-desc": (a, b) => b.title.localeCompare(a.title),
    grade: (a, b) => {
      const c = a.grade.localeCompare(b.grade);
      return c !== 0 ? c : a.title.localeCompare(b.title);
    },
    school: (a, b) => {
      const c = a.school.localeCompare(b.school);
      return c !== 0 ? c : a.title.localeCompare(b.title);
    },
  };
}

const MATTER_QUERY_FIELDS: readonly ((m: MatterIdentity) => string)[] = [
  (m) => m.title,
  (m) => m.grade,
  (m) => m.school,
  (m) => m.summary,
];

export interface MatterRowVM {
  readonly id: string;
  readonly title: string;
  readonly grade: string;
  readonly school: string;
  readonly nextDeadline: Deadline | null;
}

export interface WaitingHitVM {
  readonly key: string;
  readonly matterId: string;
  readonly matterTitle: string;
  readonly typeLabel: string;
  readonly nextAction: string;
  readonly href: string;
}

export interface MatterListKpi {
  readonly overdue: number;
  readonly dueThisWeek: number;
  readonly inFlight: number;
  readonly awaitingParent: number;
}

export interface MatterListVM {
  readonly header: PersonaHeader;
  readonly subtitle: string;
  readonly query: string;
  readonly defaultSort: string;
  readonly isEmpty: boolean;
  readonly showAdminKpi: boolean;
  readonly kpi: MatterListKpi;
  readonly waitingOnYou: readonly WaitingHitVM[];
  readonly rows: readonly MatterRowVM[];
}

export async function matterListView(
  ctx: PageRenderContext,
): Promise<MatterListVM> {
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  const kind = persona?.kind ?? "";
  const header = PERSONA_HEADER[kind] ?? FALLBACK_HEADER;

  const mocked = listMatters();
  const mockedIds = new Set(mocked.map((m) => m.id));
  const matters = await ctx.getApi(matterApiRef);
  const matterRows = matters.listMatters();
  const mattersById = new Map(matterRows.map((m) => [m.id, m]));
  const synthesized = matterRows
    .filter((m) => m.type === "student" && !mockedIds.has(m.id))
    .map((m) => synthesizeMatter(m.id, m.title, m.identifiers));
  const everything: readonly MatterIdentity[] = [...mocked, ...synthesized];

  const accessControl = await ctx.getApi(accessControlApiRef);
  const principal =
    persona === null || persona === undefined
      ? null
      : { personId: persona.id, kind: persona.kind };
  const visible: readonly MatterIdentity[] =
    principal === null
      ? []
      : await accessControl.filterReadable(
          "matter.read",
          everything,
          principal,
          (m) => ({ matterId: m.id }),
        );
  const visibleIds = visible.map((m) => m.id);
  const query = (ctx.searchParams.get("q") ?? "").trim();
  const defaultSort = defaultSortFor(kind);
  const sort = ctx.searchParams.get("sort") ?? defaultSort;

  const filtered = applyQueryFilter(visible, query, MATTER_QUERY_FIELDS);

  const iepConfig = await ctx.getApi(iepConfigApiRef);
  const docs = await ctx.getApi(documentApiRef);
  // ONE query for all visible matters' documents (was an O(matters) N+1).
  const docsByMatter = docs.listDocumentsForMatters(visibleIds);
  const deadlinesByMatter = new Map<string, readonly Deadline[]>();
  for (const m of filtered) {
    const matterDoc = mattersById.get(m.id);
    const activeIep = (docsByMatter.get(m.id) ?? [])
      .filter((d) => d.type === "iep" && d.state === "finalized")
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
    deadlinesByMatter.set(
      m.id,
      computeDeadlinesForMatter({
        matter: { id: m.id, title: m.title, identifiers: matterDoc?.identifiers ?? {} },
        activeIep,
        resolveTimelines: iepConfig.resolveTimeline,
      }),
    );
  }

  const sorted = applySort(
    filtered,
    sort,
    buildMatterComparators(deadlinesByMatter),
    defaultSort,
  );
  const subtitle = formatFilteredCount({
    shown: sorted.length,
    total: visible.length,
    noun: "matter",
  });

  // "Waiting on you" + admin KPI rollup.
  const workflowsApi = await ctx.getApi(workflowApiRef);
  const workflowsByMatter = workflowsApi.listWorkflowsForMatters(visibleIds);
  const waitingOnYou: WaitingHitVM[] = [];
  let overdue = 0;
  let dueThisWeek = 0;
  let inFlight = 0;
  let awaitingParent = 0;
  if (kind !== "") {
    for (const m of visible) {
      for (const d of deadlinesByMatter.get(m.id) ?? []) {
        if (d.daysFromNow < -365) continue;
        if (d.daysFromNow < 0) overdue += 1;
        else if (d.daysFromNow <= 7) dueThisWeek += 1;
      }
      for (const w of workflowsByMatter.get(m.id) ?? []) {
        if (FINAL_STATES.has(w.state)) continue;
        inFlight += 1;
        const spec = LIFECYCLE_SPECS[w.type];
        const step = spec
          ? [...spec.sequence, ...spec.branches].find((s) => s.state === w.state)
          : undefined;
        if (step?.waitingOn === "family" || step?.waitingOn === "student") {
          awaitingParent += 1;
        }
        // Signature-aware hit: a parent/teacher/LEA-rep with an open
        // signature slot on an adjourned ARD/annual-review gets a direct
        // "Sign X's IEP →" so they find it without URL-typing.
        if (
          (w.type === "ard" || w.type === "annual_review") &&
          w.state === "adjourned_recording" &&
          persona !== null &&
          persona !== undefined
        ) {
          const iep = (docsByMatter.get(m.id) ?? []).find((d) => d.type === "iep");
          if (iep !== undefined) {
            const mySlot = docs
              .listSignaturesForDocument(iep.id)
              .find((s) => s.partyId === persona.id && s.signedAt === null);
            if (mySlot !== undefined) {
              waitingOnYou.push({
                key: `sign-${iep.id}`,
                matterId: m.id,
                matterTitle: m.title,
                typeLabel: "IEP signature",
                nextAction: `Sign ${m.title}'s IEP`,
                href: `/matters/${m.id}/documents/${iep.id}#signatures`,
              });
            }
          }
        }
        if (step?.waitingOn === undefined) continue;
        if (!isViewerActor(step.waitingOn, kind)) continue;
        waitingOnYou.push({
          key: w.id,
          matterId: w.matterId,
          matterTitle: m.title,
          typeLabel: spec?.typeLabel ?? w.type,
          nextAction: step.nextAction ?? `Advance ${spec?.typeLabel ?? w.type}`,
          href: `/matters/${w.matterId}/workflows/${w.id}`,
        });
      }
    }
  }

  const rows: readonly MatterRowVM[] = sorted.map((m) => ({
    id: m.id,
    title: m.title,
    grade: m.grade,
    school: m.school,
    nextDeadline: pickNextDeadline(deadlinesByMatter.get(m.id) ?? []),
  }));

  return {
    header,
    subtitle,
    query,
    defaultSort,
    isEmpty: sorted.length === 0,
    showAdminKpi: kind === "administrator" || kind === "auditor",
    kpi: { overdue, dueThisWeek, inFlight, awaitingParent },
    waitingOnYou,
    rows,
  };
}
