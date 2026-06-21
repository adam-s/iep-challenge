// peopleListView — the /people directory landing's business logic + non-UI
// state as a pure per-request selector (component-logic-separation.md). Runs
// the FERPA visibility scope (staff see everyone; family/student see only
// people sharing a readable matter), filters/sorts, builds each row's
// relationship line, and resolves the add-person affordance. Returns a
// render-ready PeopleListVM; PeopleListView renders it with no API access.

import {
  accessControlApiRef,
  humanizeIdentifier,
  identityApiRef,
} from "@plugin/core";
import { matterApiRef } from "@plugin/matter";
import {
  applyQueryFilter,
  applySort,
  formatFilteredCount,
  type Comparator,
  type PageRenderContext,
} from "@plugin/ui";
import { directoryApiRef } from "./apiRefs.js";
import { getDenialCopy } from "./denialCopy.js";
import { STAFF_DIRECTORY_TRUST } from "./staffTrust.js";
import type { Party } from "./types.js";

const RELATIONSHIP_VERB: Readonly<Record<string, string>> = {
  "directory.CASE_MANAGES": "Case manager for",
  "directory.GUARDIAN_OF": "Parent of",
  "directory.TEACHES": "Teacher of",
};

function joinStudentTitles(titles: readonly string[]): string {
  if (titles.length === 0) return "";
  if (titles.length === 1) return titles[0]!;
  if (titles.length === 2) return `${titles[0]} and ${titles[1]}`;
  return `${titles[0]}, ${titles[1]}, +${titles.length - 2} more`;
}

const DEFAULT_SORT = "name-asc";

const PARTY_COMPARATORS: Readonly<Record<string, Comparator<Party>>> = {
  "name-asc": (a, b) => a.displayName.localeCompare(b.displayName),
  "name-desc": (a, b) => b.displayName.localeCompare(a.displayName),
  kind: (a, b) => {
    const c = a.kind.localeCompare(b.kind);
    return c !== 0 ? c : a.displayName.localeCompare(b.displayName);
  },
};

const PARTY_QUERY_FIELDS: readonly ((p: Party) => string)[] = [
  (p) => p.displayName,
  (p) => p.role,
  (p) => humanizeIdentifier(p.kind),
];

const PERSONA_HEADER: Readonly<{
  [kind: string]: { eyebrow: string; title: string };
}> = {
  family: { eyebrow: "People", title: "Your team" },
  student: { eyebrow: "People", title: "Your team" },
};

export interface PersonRowVM {
  readonly id: string;
  readonly displayName: string;
  readonly initials: string;
  readonly kind: string;
  readonly kindLabel: string;
  readonly subline: string;
}

export interface PeopleListVM {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly query: string;
  readonly defaultSort: string;
  readonly isStaff: boolean;
  readonly isEmpty: boolean;
  readonly canAddPerson: { readonly ok: true } | { readonly ok: false; readonly reason: string };
  readonly rows: readonly PersonRowVM[];
}

export async function peopleListView(
  ctx: PageRenderContext,
): Promise<PeopleListVM> {
  const directory = await ctx.getApi(directoryApiRef);
  const identity = await ctx.getApi(identityApiRef);
  const persona = await identity.getActivePersona();
  const kind = persona?.kind ?? "";

  const everyone = directory.list().filter((p) => p.kind !== "system");

  let all: readonly Party[];
  if (persona === null || persona === undefined) {
    all = [];
  } else if (STAFF_DIRECTORY_TRUST.has(kind)) {
    all = everyone;
  } else {
    // Family / student see only people connected to matters they can read.
    // Compute the readable-matter set via matter.read + filterReadable, then
    // collect every party with an edge into any of those matters.
    const accessControlForScope = await ctx.getApi(accessControlApiRef);
    const principalScope = { personId: persona.id, kind: persona.kind };
    const everyMatter = await ctx
      .getApi(matterApiRef)
      .then((m) => m.listMatters().filter((mm) => mm.type === "student"));
    const readable = await accessControlForScope.filterReadable(
      "matter.read",
      everyMatter,
      principalScope,
      (m) => ({ matterId: m.id }),
    );
    const reachableIds = new Set<string>([persona.id]);
    for (const matter of readable) {
      for (const pid of directory.listPartyIdsForMatter(matter.id)) {
        reachableIds.add(pid);
      }
    }
    all = everyone.filter((p) => reachableIds.has(p.id));
  }

  const query = (ctx.searchParams.get("q") ?? "").trim();
  const sort = ctx.searchParams.get("sort") ?? DEFAULT_SORT;
  const filtered = applyQueryFilter(all, query, PARTY_QUERY_FIELDS);
  const sorted = applySort(filtered, sort, PARTY_COMPARATORS, DEFAULT_SORT);

  const matters = await ctx.getApi(matterApiRef);
  function relationshipLineFor(p: Party): string | null {
    if (p.kind === "student") return null;
    const verbs = new Map<string, string[]>();
    const edges = directory.listEdgesForParty(p.id).filter((e) => {
      if (e.endAt === null) return true;
      const ms = Date.parse(e.endAt);
      return Number.isNaN(ms) || ms > Date.now();
    });
    for (const edge of edges) {
      const verb = RELATIONSHIP_VERB[edge.predicate];
      if (verb === undefined) continue;
      const matter = matters.getMatter(edge.matterId);
      if (matter === undefined) continue;
      const list = verbs.get(verb) ?? [];
      list.push(matter.title);
      verbs.set(verb, list);
    }
    if (verbs.size === 0) return null;
    return [...verbs.entries()]
      .map(([verb, titles]) => `${verb} ${joinStudentTitles(titles)}`)
      .join(" · ");
  }

  const rows: readonly PersonRowVM[] = sorted.map((p) => {
    const relationshipLine = relationshipLineFor(p);
    return {
      id: p.id,
      displayName: p.displayName,
      initials: p.initials,
      kind: p.kind,
      kindLabel: humanizeIdentifier(p.kind),
      subline:
        relationshipLine !== null ? `${p.role} · ${relationshipLine}` : p.role,
    };
  });

  const subtitle = formatFilteredCount({
    shown: sorted.length,
    total: all.length,
    noun: { singular: "person", plural: "people" },
  });

  const header =
    PERSONA_HEADER[kind] ??
    ({ eyebrow: "District directory", title: "People" } as const);

  let canAddPerson: PeopleListVM["canAddPerson"] = {
    ok: false,
    reason: "Sign in to add people.",
  };
  if (persona !== undefined && persona !== null) {
    const accessControl = await ctx.getApi(accessControlApiRef);
    const decision = await accessControl.canPerform(
      "directory.addPerson",
      {},
      { personId: persona.id, kind: persona.kind },
    );
    canAddPerson = decision.ok
      ? { ok: true }
      : { ok: false, reason: getDenialCopy("directory.addPerson").short };
  }

  return {
    eyebrow: header.eyebrow,
    title: header.title,
    subtitle,
    query,
    defaultSort: DEFAULT_SORT,
    isStaff: STAFF_DIRECTORY_TRUST.has(kind),
    isEmpty: sorted.length === 0,
    canAddPerson,
    rows,
  };
}
