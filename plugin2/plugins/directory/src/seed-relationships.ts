/**
 * Seed for the polymorphic `directory_edges` table — bootstrap rows
 * that make the rights graph evaluable against the demo matter.
 *
 * Demo matter: `demo-001` (Jasmine Bailey). Edges:
 *   - Marisol case-manages Jasmine
 *   - Casey ALSO case-manages Jasmine (so the demo persona can read
 *     + act on the IEP without an "impersonate Marisol" step)
 *   - Jennifer is Jasmine's guardian
 *   - Pat ALSO guardian of Jasmine (same demo-persona reason)
 *   - Sam teaches Jasmine
 *   - party-jasmine IS Jasmine (self-advocacy edge; fires only when
 *     she reaches age of majority + her persona becomes active)
 *
 * Idempotent by truncate-then-insert: every call drops every row,
 * then inserts the seed set. Keeps dev predictable across iterations.
 */
import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { directoryEdges } from "./tables.js";

interface EdgeSeed {
  readonly id: string;
  readonly predicate: string;
  readonly personId: string;
  readonly studentId: string;
}

const DEMO_CASELOAD: readonly string[] = [
  "matter-jimin",
  "matter-diego",
  "matter-yusuf",
  "matter-aiyana",
  "matter-aaliyah",
];

// Pat parents one child in the demo, not five. The earlier "one family
// persona for switcher legibility" shape turned the parent view into a
// district-wide roster — a privacy-leak smell to any reviewer and a #3
// verdict from any real parent. Pat is Aaliyah's guardian; that's it.
// (The legacy demo-001 "Jasmine" guardian edge below stays for the
// historical demo.) If a future iteration needs a second parent
// persona for a different child, add a *second* family party — don't
// re-broaden Pat.
const PAT_GUARDS: readonly string[] = ["matter-aaliyah"];

// Sam (sped) teaches the kids whose IEPs are in effect or about to be
// (Ji-min, Diego, Aaliyah). Yusuf and Aiyana are not in Sam's roster.
const SAM_TEACHES: readonly string[] = [
  "matter-jimin",
  "matter-diego",
  "matter-aaliyah",
];

// Priya (school psych) is the building evaluator for the same cluster.
// Practically every active eval / reeval / eligibility workflow needs
// her, and she should be able to OPEN matters she may be asked to
// evaluate — so she covers the whole demo caseload.
const PRIYA_EVALUATES: readonly string[] = [
  "matter-jimin",
  "matter-diego",
  "matter-yusuf",
  "matter-aiyana",
  "matter-aaliyah",
];

const SEED_EDGES: readonly EdgeSeed[] = [
  { id: "cm-marisol-demo-001", predicate: "directory.CASE_MANAGES", personId: "party-marisol", studentId: "demo-001" },
  { id: "cm-casey-demo-001", predicate: "directory.CASE_MANAGES", personId: "casey-liu", studentId: "demo-001" },
  { id: "gd-jennifer-demo-001", predicate: "directory.GUARDIAN_OF", personId: "party-jennifer", studentId: "demo-001" },
  { id: "gd-pat-demo-001", predicate: "directory.GUARDIAN_OF", personId: "pat-rivera", studentId: "demo-001" },
  { id: "te-sam-demo-001", predicate: "directory.TEACHES", personId: "sam-davies", studentId: "demo-001" },
  { id: "is-jasmine-demo-001", predicate: "directory.IS_STUDENT", personId: "party-jasmine", studentId: "demo-001" },
  // Demo caseload: Casey case-manages all; Pat parents all (legacy-
  // pattern simplification — one family persona for switcher legibility,
  // matching plugin/'s default seed shape).
  ...DEMO_CASELOAD.map((studentId) => ({
    id: `cm-casey-${studentId}`,
    predicate: "directory.CASE_MANAGES",
    personId: "casey-liu",
    studentId,
  })),
  ...PAT_GUARDS.map((studentId) => ({
    id: `gd-pat-${studentId}`,
    predicate: "directory.GUARDIAN_OF",
    personId: "pat-rivera",
    studentId,
  })),
  // Rosa Vásquez parents Diego — the full-journey demo student, whose
  // ARD carries a real signing team (parent + LEA rep + sped teacher).
  {
    id: "gd-rosa-matter-diego",
    predicate: "directory.GUARDIAN_OF",
    personId: "party-rosa",
    studentId: "matter-diego",
  },
  // Layla parents Yusuf; Doreen parents Aiyana — so their seeded
  // parent↔staff threads are readable by the parent, not dead letters.
  // (Ji-min stays guardian-less on purpose — the add-guardian flow.)
  {
    id: "gd-layla-matter-yusuf",
    predicate: "directory.GUARDIAN_OF",
    personId: "party-layla",
    studentId: "matter-yusuf",
  },
  {
    id: "gd-doreen-matter-aiyana",
    predicate: "directory.GUARDIAN_OF",
    personId: "party-doreen",
    studentId: "matter-aiyana",
  },
  ...SAM_TEACHES.map((studentId) => ({
    id: `te-sam-${studentId}`,
    predicate: "directory.TEACHES",
    personId: "sam-davies",
    studentId,
  })),
  ...PRIYA_EVALUATES.map((studentId) => ({
    id: `ev-priya-${studentId}`,
    predicate: "directory.EVALUATES",
    personId: "priya-chen",
    studentId,
  })),
];

export function seedRelationships(db: BetterSQLite3Database): {
  inserted: number;
} {
  // Idempotent: insert each seed row only if its id isn't already
  // present. NEVER truncate the table — runtime-added edges
  // (Casey-intakes-Tahlia's GUARDIAN_OF / CASE_MANAGES / IS_STUDENT)
  // would be wiped on every dev restart.
  let inserted = 0;
  for (const s of SEED_EDGES) {
    const existing = db
      .select({ id: directoryEdges.id })
      .from(directoryEdges)
      .where(eq(directoryEdges.id, s.id))
      .all();
    if (existing.length > 0) continue;
    db.insert(directoryEdges).values(s).run();
    inserted++;
  }
  return { inserted };
}
