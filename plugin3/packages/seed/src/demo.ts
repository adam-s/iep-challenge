/**
 * The `demo` scenario — the original dev caseload. Shaped to exercise the caseload
 * across the dev personas: casey (case_manager) manages four students with a spread
 * of IEP HEAD states; morgan owns two (so casey's list excludes one); pat (family)
 * guards two (so the family view is non-empty); avery (administrator) sees all.
 * Each student has one IEP with an opening conversation (case manager ⇄ guardian).
 */
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { ANNUAL_REVIEW_CLOCK, ARD_MACHINE_ID, ARD_TOPIC, ARD_WORKFLOW_TYPE } from "@keystone/plugin-iep-meeting-common";
import type { PersonaKind } from "@keystone/plugin-directory-common";
import {
  PROGRESS_CHANNEL,
  PROGRESS_DOC_TYPE,
  PROGRESS_NOTICE,
  PROGRESS_TOPIC,
  progressClockId,
} from "@keystone/plugin-progress-common";
import type { SeedDeps } from "./helpers.js";
import { seedComment, seedDocument, seedEdge, seedIep, seedMatter, seedPerson, seedSignature, seedWorkflow } from "./helpers.js";

/** The real humans behind the demo edges — the people registry the admin manages. */
const PEOPLE: readonly { id: string; name: string; kind: PersonaKind; email: string }[] = [
  { id: "casey", name: "Casey Brooks", kind: "case_manager", email: "casey.brooks@lincoln.k12" },
  { id: "morgan", name: "Morgan Ellis", kind: "case_manager", email: "morgan.ellis@lincoln.k12" },
  { id: "avery", name: "Avery Diaz", kind: "administrator", email: "avery.diaz@lincoln.k12" },
  { id: "pat", name: "Pat Nguyen", kind: "family", email: "pat.nguyen@gmail.com" },
  { id: "fam-ada", name: "Lin Lovelace", kind: "family", email: "lin.lovelace@gmail.com" },
  { id: "fam-riley", name: "Robin Kim", kind: "family", email: "robin.kim@gmail.com" },
  { id: "fam-jordan", name: "Jamie Smith", kind: "family", email: "jamie.smith@gmail.com" },
  { id: "fam-dana", name: "Sandra Lee", kind: "family", email: "sandra.lee@gmail.com" },
];

interface DemoStudent {
  readonly matterId: string;
  readonly name: string;
  readonly caseManager: string;
  readonly guardian?: string;
  readonly ardState: string | null;
}

const ROSTER: readonly DemoStudent[] = [
  { matterId: "m-sam", name: "Sam Carter", caseManager: "casey", guardian: "pat", ardState: "active" },
  { matterId: "m-ada", name: "Ada Lovelace", caseManager: "casey", guardian: "fam-ada", ardState: "adjourned_recording" },
  { matterId: "m-riley", name: "Riley Kim", caseManager: "casey", guardian: "fam-riley", ardState: "in_meeting" },
  { matterId: "m-jordan", name: "Jordan Smith", caseManager: "casey", guardian: "fam-jordan", ardState: null },
  { matterId: "m-dana", name: "Dana Lee", caseManager: "morgan", guardian: "fam-dana", ardState: "active" },
  { matterId: "m-eli", name: "Eli Park", caseManager: "morgan", guardian: "pat", ardState: "active" },
];

export function seedDemo(deps: SeedDeps): void {
  // The people registry first — the case managers, admin, and guardians the edges
  // below reference (so the admin People table shows real names, not bare ids).
  for (const p of PEOPLE) seedPerson(deps, { id: p.id, displayName: p.name, kind: p.kind, email: p.email });

  for (const s of ROSTER) {
    seedMatter(deps, { id: s.matterId, title: s.name });
    seedEdge(deps, { predicate: DirectoryPredicate.CASE_MANAGES, subject: s.caseManager, object: s.matterId });
    if (s.guardian !== undefined) seedEdge(deps, { predicate: DirectoryPredicate.GUARDIAN_OF, subject: s.guardian, object: s.matterId });
    if (s.ardState !== null) {
      seedWorkflow(deps, {
        id: `ard-${s.matterId}`,
        matterId: s.matterId,
        type: ARD_WORKFLOW_TYPE,
        machineId: ARD_MACHINE_ID,
        state: s.ardState,
        requiredRoles: ["parent", "lea_representative", "special_ed_teacher"],
      });
      if (s.ardState === "active") {
        // The §300.324(b) clock advanceArd would have armed at activation —
        // due 1yr after the 2025-06-12 signing below, ~2 weeks out, so the
        // caseload review column reads "Due soon" (the compliance alert).
        deps.deadlines.arm({
          targetId: `ard-${s.matterId}`,
          clockId: ANNUAL_REVIEW_CLOCK,
          channel: "iep-meeting",
          dueAt: "2026-06-12T10:00:00.000Z",
          topic: ARD_TOPIC,
          notice: { visibility: "family", title: "Annual review due", detail: "An IEP must be reviewed at least once a year" },
        });
      }
    }

    // The ONE IEP per student + its opening conversation.
    if (s.guardian === undefined) continue;
    const iepId = `iep-${s.matterId}`;
    const signed = s.ardState === "active";
    if (!seedIep(deps, { id: iepId, matterId: s.matterId, title: `${s.name} — Annual IEP 2026`, authorPartyId: s.caseManager, active: signed, openedAt: "2026-05-18T09:00:00.000Z" })) continue;
    seedComment(deps, { id: `${iepId}-m1`, matterId: s.matterId, iepId, author: s.caseManager, to: s.guardian, at: "2026-05-20T15:00:00.000Z", body: `Opening ${s.name}'s annual IEP for review. I've drafted updated goals — please take a look before we meet.` });
    seedComment(deps, { id: `${iepId}-m2`, matterId: s.matterId, iepId, author: s.guardian, to: s.caseManager, at: "2026-05-21T16:30:00.000Z", body: "Thanks — the goals look good. I'd like to talk through services at the meeting." });
    if (signed) {
      // Executed ~11.5 months ago, so the annual review (effective + 1yr) lands
      // ~2 weeks out — the timeline reads "due soon" (the compliance alert).
      seedSignature(deps, { iepId, partyId: s.guardian, role: "parent", at: "2025-06-12T10:00:00.000Z" });
      seedSignature(deps, { iepId, partyId: s.caseManager, role: "case_manager", at: "2025-06-12T14:00:00.000Z" });
    } else if (s.ardState === "adjourned_recording") {
      // Signing window: parent signed; case_manager + lea_representative PENDING.
      // A third pending slot keeps the case manager's sign from being the LAST one
      // (the last would advance the ARD machine, which a seeded ARD can't satisfy).
      seedSignature(deps, { iepId, partyId: s.guardian, role: "parent", at: "2026-05-22T10:00:00.000Z" });
      seedSignature(deps, { iepId, partyId: s.caseManager, role: "case_manager" });
      seedSignature(deps, { iepId, partyId: "avery", role: "lea_representative" });
      // Adjournment shared the document with the family (mirrors the live path).
      deps.documents.updateDocumentState(iepId, "pending_signatures", "2026-05-21T16:00:00.000Z");
    }
  }

  // ── P7 surfaces, visible on first boot ──────────────────────────────────────
  // Riley is 12: the detail mutation would arm the two AGE clocks when a DOB is
  // recorded — the seed mirrors it (transition flag at the 13th birthday, the
  // §300.320(c) rights-transfer notice at the 17th).
  const riley = deps.matter.getMatter("m-riley");
  if (riley !== undefined && riley.identifiers["dateOfBirth"] === undefined) {
    deps.matter.updateIdentifiers("m-riley", { ...riley.identifiers, dateOfBirth: "2014-03-09", grade: "6" });
    deps.deadlines.arm({
      targetId: "m-riley",
      clockId: "transition_14",
      channel: "milestones",
      dueAt: "2027-03-09T00:00:00.000Z",
      topic: "caseload/notices",
      notice: { visibility: "family", title: "Transition planning is due before age 14", detail: "The next annual review must add postsecondary goals" },
    });
    deps.deadlines.arm({
      targetId: "m-riley",
      clockId: "age_of_majority_18",
      channel: "milestones",
      dueAt: "2031-03-09T00:00:00.000Z",
      topic: "caseload/notices",
      notice: { visibility: "family", title: "Rights transfer at 18 — notice due", detail: "The IEP must state that rights transfer to the student at the age of majority" },
    });
  }
  // Sam's in-force IEP reports progress each marking period: one SENT report of
  // record, with the NEXT period's clock armed (the recurring chain mid-flight —
  // due soon, so the compliance strip shows it).
  seedDocument(deps, { id: "progress-m-sam-1", matterId: "m-sam", type: PROGRESS_DOC_TYPE, title: "Progress — Spring 2026", state: "sent", authorPartyId: "casey", at: "2026-03-15T09:00:00.000Z" });
  const report = deps.documents.getDocument("progress-m-sam-1");
  if (report !== undefined && report.profile["status"] === undefined) {
    deps.documents.updateDocumentProfile("progress-m-sam-1", {
      period: "Spring 2026",
      narrative: "Sam is reading with growing confidence; decoding goals on pace.",
      status: "on_track",
    });
    deps.deadlines.arm({
      targetId: "m-sam",
      clockId: progressClockId(2),
      channel: PROGRESS_CHANNEL,
      dueAt: "2026-06-13T09:00:00.000Z", // ~90 days after the spring report — due soon
      topic: PROGRESS_TOPIC,
      notice: PROGRESS_NOTICE,
    });
  }
}
