import "server-only";
import type { Database } from "@iep/data";
import { messagingQueries, roleAssignmentQueries, userQueries } from "@iep/data";
import {
  type MessagingAudienceBasis,
  type MessagingThreadKind,
  type Thread,
  type ThreadMessage,
} from "@iep/data/schema";
import {
  type AudienceSelector,
  type AudienceSupplementary,
  type SystemMessageAudience,
  type SystemMessageKind,
  type SystemMessagePayload,
  renderSystemMessageBody,
  resolveAudience,
} from "@iep/domain/messaging";
import type { GraphEdge, PersonaKind } from "@iep/domain/rights";

// Body length floor + ceiling for human-composed messages. Mirrors
// messaging-spec §5.2 ("Body length 1..4000"). Enforced both at the
// composer's textarea and here as the server-side floor.
export const HUMAN_MESSAGE_BODY_MIN = 1;
export const HUMAN_MESSAGE_BODY_MAX = 4000;

// Messaging Phase 2 — services.messages.* business helpers.
//
// The cycle-38 query helpers in @iep/data/queries/messaging are pure
// SQL wrappers that compose inside a transaction; the cycle-39 domain
// module shipped the AudienceSelector type + resolveAudience pure
// function. This file is the business layer that joins them:
//
//   ensureParentCmThread     — idempotent thread materialization
//   sendSystemMessage        — write a system-origin auto-post
//   listForPersona           — inbox query with unread counts
//   getThreadForPersona      — thread-detail with access check
//
// Auto-posts call ensureParentCmThread + sendSystemMessage. The PWN
// delivery mutation invokes the pair inside a try/catch so a messaging
// failure cannot roll back the underlying state transition.

// ── Types ─────────────────────────────────────────────────────────────

export interface EnsureParentCmThreadInput {
  studentId: string;
  /**
   * The persona triggering the materialization, attributed as
   * `createdByPersonId` on the row. Optional so a system-origin
   * trigger (e.g. PWN delivery scheduled from a job) can omit it.
   */
  actingPersonId?: string;
}

export interface EnsurePlanTeamThreadInput {
  iepVersionId: string;
  /**
   * The persona triggering the materialization, attributed as
   * `createdByPersonId` on the row. Optional so a system-origin
   * trigger (e.g. ARD consensus auto-post from a scheduled finalize
   * job) can omit it.
   */
  actingPersonId?: string;
}

export interface EnsureDistrictAnnouncementThreadInput {
  /**
   * The persona-kind cohort the announcement is addressed to. The
   * resolver fans out to every active persona holding any of these
   * kinds at the moment of materialization. Empty array is rejected
   * upstream by the composer's submit gate — the thread would have
   * zero recipients and no one to read it.
   */
  audienceKinds: PersonaKind[];
  /**
   * The administrator authoring the announcement. Stamped onto
   * `createdByPersonId` for the audit trail; also added to the
   * audience projection so the author can see their own thread in
   * their inbox even when their persona kind isn't part of the
   * `audienceKinds` cohort (an admin sending to guardians + teachers,
   * for example, would otherwise lose visibility of the thread they
   * just authored).
   */
  actingPersonId: string;
}

export interface ReconcileThreadAudienceResult {
  /** Number of (thread, person) audience-projection rows inserted. */
  added: number;
  /** Number of (thread, person) audience-projection rows removed. */
  removed: number;
}

export interface ReconcileAfterEdgeChangeInput {
  /**
   * The iep_version whose plan_team thread audience may have shifted.
   * When provided, the helper reconciles the plan_team thread pinned to
   * this version (if one has been materialized). Required for the
   * mutations that wire in today — goal owner changes, supplement /
   * service-plan responsible-for assignments — all of which know the
   * affected iep_version directly.
   *
   * Optional so a future call-site (CM reassignment across a student's
   * IEPs) can omit it and rely on `studentId` to fan out across every
   * plan_team thread the student has had.
   */
  iepVersionId?: string;
  /**
   * The student whose plan_team threads may have shifted. Wired into
   * the CASE_MANAGES (re)assignment path (`student-case-managed`
   * mutation): the helper fans out via `listPlanTeamThreadsForStudent`
   * across every open plan_team thread for the student's IEP versions
   * and reconciles each. Ignored when `iepVersionId` is also supplied
   * (the caller-known version wins).
   */
  studentId?: string;
}

export interface ReconcileAfterEdgeChangeResult {
  /** Number of plan_team threads inspected. */
  threadsConsidered: number;
  /** Aggregate adds across every reconciled thread. */
  added: number;
  /** Aggregate removes across every reconciled thread. */
  removed: number;
}

export interface SendSystemMessageInput {
  threadId: string;
  kind: SystemMessageKind;
  payload: SystemMessagePayload;
  /**
   * Voice the stored body uses. The body in `messages.body` is the
   * audience the thread is primarily addressed to — parent_cm_1to1 is
   * "family"; staff-only threads (specialist_cm, plan_team when no
   * guardian is in audience) are "staff". The render path can re-derive
   * either voice from `relatedEvent.payload`, so this is the floor
   * voice persisted at write time. Auto-post call-sites pass the value
   * that matches the thread they materialized.
   */
  audience: SystemMessageAudience;
}

export interface SendHumanMessageInput {
  threadId: string;
  /**
   * The composing persona. Must be in the thread's resolved audience
   * set; the helper refuses with a descriptive error otherwise. NEVER
   * null — system auto-posts go through sendSystemMessage.
   */
  senderPersonId: string;
  body: string;
}

export interface ListForPersonaOptions {
  limit?: number;
}

// One row in the inbox-list response. Mirrors the schema shape from
// `@iep/data/queries/messaging.ts#ThreadInboxRow` and folds the most
// recent message + unread count alongside, so the surface can render
// the row without a second round-trip.
export interface ThreadWithLastMessage {
  thread: Thread;
  basis: MessagingAudienceBasis;
  audienceGrantedAt: Date;
  lastMessage: ThreadMessage | null;
  unreadCount: number;
}

export interface ThreadWithMessages {
  thread: Thread;
  basis: MessagingAudienceBasis;
  audienceGrantedAt: Date;
  messages: ThreadMessage[];
}

// Persistent-storage selector shape — the JSON we drop into the
// `messaging_threads.audience_selector` column for a parent_cm_1to1
// thread. Identical to the domain selector but typed locally so the
// JSON write doesn't depend on a `kind` literal getting renamed.
type ParentCmAudienceSelector = Extract<
  AudienceSelector,
  { kind: "parent_cm_1to1" }
>;

// Plan-team selector shape. Materialized on ARD consensus / activation
// per messaging-spec §2 — every active member of the team for an IEP
// version (CMs, guardians, providers, teachers via section enrollment,
// responsible parties on contained goals/supports).
type PlanTeamAudienceSelector = Extract<
  AudienceSelector,
  { kind: "plan_team" }
>;

// ── Sub-service shape ─────────────────────────────────────────────────
// The messaging helpers reach into rights (loadActiveEdges) + the
// low-level messaging query namespace. Type the dependency narrowly so
// test doubles can stub a minimal subset without faking the entire
// Services tree AND so this file doesn't import the composed Services
// shape (the composition itself re-exports messages, which would
// circle back through here).

interface MessagingServices {
  rights: {
    loadActiveEdges: (
      db: Database,
      asOf?: Date,
    ) => Promise<ReadonlyArray<GraphEdge>>;
  };
  messages: {
    createThread: typeof messagingQueries.createThread;
    appendMessage: typeof messagingQueries.appendMessage;
    listThreadsForPerson: typeof messagingQueries.listThreadsForPerson;
    listMessagesInThread: typeof messagingQueries.listMessagesInThread;
    setAudienceResolution: typeof messagingQueries.setAudienceResolution;
    markRead: typeof messagingQueries.markRead;
    countUnreadInThreadForPerson: typeof messagingQueries.countUnreadInThreadForPerson;
    countUnreadInThreadsForPerson: typeof messagingQueries.countUnreadInThreadsForPerson;
    findThreadByIepVersionAndKind: typeof messagingQueries.findThreadByIepVersionAndKind;
    findThreadById: typeof messagingQueries.findThreadById;
    findThreadForPersona: typeof messagingQueries.findThreadForPersona;
    listPlanTeamThreadsForStudent: typeof messagingQueries.listPlanTeamThreadsForStudent;
    listAudienceResolutionsForThread: typeof messagingQueries.listAudienceResolutionsForThread;
    deleteAudienceResolutions: typeof messagingQueries.deleteAudienceResolutions;
  };
  /**
   * Directory + role-assignment access. Only the cohort-fanout helpers
   * (district announcement audience materialization) reach for these;
   * threaded narrowly so the messaging tests don't have to stub a wider
   * services tree than the helpers actually use.
   */
  directory?: {
    listUsersByRoles: typeof userQueries.listUsersByRoles;
  };
  roleGrants?: {
    list: typeof roleAssignmentQueries.listRoleAssignments;
  };
}

// ── ensureParentCmThread ──────────────────────────────────────────────

/**
 * Idempotent: returns the existing `parent_cm_1to1` thread for the
 * given studentId or creates one. On creation the audience selector
 * (guardian + case_manager union over the student) is resolved against
 * the live rights graph and materialized into
 * `messaging_thread_audience_resolutions` so the inbox-list query is a
 * single equality scan on `person_id`.
 *
 * Safe to call repeatedly — the lookup-then-insert race is acceptable
 * here because parent_cm_1to1 is a per-student singleton and the
 * concurrent-creation case still leaves both creators with the same
 * audience set; a follow-up cycle adds a unique partial index on
 * (student_id) where thread_kind = 'parent_cm_1to1' to harden against
 * the race at the DB layer.
 */
export async function ensureParentCmThread(
  db: Database,
  services: MessagingServices,
  input: EnsureParentCmThreadInput,
): Promise<Thread> {
  const { studentId, actingPersonId } = input;

  // 1. Lookup-existing. We can't filter by student + kind via the
  //    listThreadsForPerson helper (it's audience-scoped), so for the
  //    Phase-2 slice we go direct through the messages namespace by
  //    enumerating the actor's threads then matching. The actor is
  //    always in the audience of a parent_cm_1to1 thread they trigger
  //    (CM or guardian); the listForPerson path is the cheapest read
  //    that respects the audience projection.
  //
  //    A future cycle promotes a `findThreadByStudentAndKind` helper
  //    onto the data layer; until then we accept O(N) over the actor's
  //    inbox, which is bounded by their caseload.
  if (actingPersonId) {
    const candidates = await services.messages.listThreadsForPerson(
      db,
      actingPersonId,
      { limit: 200 },
    );
    const match = candidates.find(
      (row) =>
        row.studentId === studentId &&
        row.threadKind === ("parent_cm_1to1" satisfies MessagingThreadKind),
    );
    if (match) {
      // listThreadsForPerson returns an inbox-row shape; strip the
      // audience-projection columns to return a clean Thread.
      const { basis: _b, audienceGrantedAt: _g, ...thread } = match;
      return thread;
    }
  }

  // 2. Create. The selector JSON is the canonical parent_cm_1to1
  //    shape; resolution happens immediately so the inbox-list query
  //    sees the audience before the next message lands.
  const selector: ParentCmAudienceSelector = {
    kind: "parent_cm_1to1",
    studentId,
  };

  const thread = await services.messages.createThread(db, {
    studentId,
    threadKind: "parent_cm_1to1",
    audienceSelector: selector,
    createdByPersonId: actingPersonId ?? null,
    iepVersionId: null,
    meetingId: null,
  });

  // 3. Materialize audience. resolveAudience for parent_cm_1to1 reads
  //    GUARDIAN_OF + CASE_MANAGES edges directly off the graph; no
  //    supplementary maps required.
  await materializeParentCmAudience(db, services, thread.id, studentId);

  return thread;
}

// ── ensurePlanTeamThread ──────────────────────────────────────────────

/**
 * Idempotent: returns the existing `plan_team` thread for the given
 * iepVersionId or creates one. Mirrors ensureParentCmThread but pivots
 * on the IEP version — a new annual ARD spawns a fresh plan-team thread
 * for the new version, the prior version's thread stays in the audit
 * trail (and may be archived by a later cycle when the version is
 * superseded).
 *
 * Lookup is direct on (threadKind: "plan_team", iepVersionId) via
 * `findThreadByIepVersionAndKind` — unlike parent_cm_1to1 where the
 * triggering actor is always a guardian/CM (and therefore in the
 * audience-scoped read path), plan-team materialization can be
 * triggered by an actor outside the team (admin running an ARD
 * transition, scheduled job). The direct lookup keeps the helper
 * audience-agnostic.
 *
 * On create the audience is resolved via resolveAudience({ kind:
 * "plan_team", iepVersionId }) using the live rights graph plus an
 * AudienceSupplementary map built from the version → student fold
 * (graph carries it via HAS_ACTIVE_IEP; supplementary is defensive for
 * mid-activation states). Each member row carries a basis tag derived
 * from the edge predicate that justifies access (guardian_of /
 * case_manages / teaches / serves / responsible_for / system).
 */
export async function ensurePlanTeamThread(
  db: Database,
  services: MessagingServices,
  input: EnsurePlanTeamThreadInput,
): Promise<Thread> {
  const { iepVersionId, actingPersonId } = input;

  // 1. Lookup-existing. The data-layer helper already filters out
  //    archived rows so we always return the live thread for this
  //    version (or undefined). When the annual ARD lands and the
  //    archive flow runs, the same call will return undefined and
  //    spawn a fresh thread for the new version.
  const existing = await services.messages.findThreadByIepVersionAndKind(
    db,
    iepVersionId,
    "plan_team" satisfies MessagingThreadKind,
  );
  if (existing) return existing;

  // 2. Create. Selector JSON is the canonical plan_team shape; live
  //    audience resolution + projection materialization happen below
  //    so the inbox-list query sees the audience before the next
  //    message lands. studentId is denormalized onto the thread row so
  //    the inbox grouping ("by child") doesn't have to walk the
  //    version → ieps join.
  const selector: PlanTeamAudienceSelector = {
    kind: "plan_team",
    iepVersionId,
  };

  // Resolve the audience + supplementary map first. We need the
  // studentId for the thread row, so we do the supplementary build
  // here and reuse it for the audience materialization below.
  const edges = await services.rights.loadActiveEdges(db);
  const supplementary = buildPlanTeamSupplementary(edges, iepVersionId);
  const studentId = supplementary.studentByIepVersion?.get(iepVersionId) ?? null;

  const thread = await services.messages.createThread(db, {
    studentId,
    threadKind: "plan_team",
    audienceSelector: selector,
    createdByPersonId: actingPersonId ?? null,
    iepVersionId,
    meetingId: null,
  });

  // 3. Materialize audience. Hand the already-loaded edges + the
  //    supplementary map to the projection seeder so we don't reload.
  await materializePlanTeamAudience(
    db,
    services,
    thread.id,
    selector,
    edges,
    supplementary,
  );

  return thread;
}

// ── ensureDistrictAnnouncementThread ──────────────────────────────────

// Persistent-storage selector shape for a district_announcement thread.
// The audienceKinds list freezes the cohort the announcement was
// addressed to at composition time — a reconcile pass later on can
// re-resolve who currently holds those persona kinds, but it never
// widens the cohort itself.
type DistrictAnnouncementAudienceSelector = Extract<
  AudienceSelector,
  { kind: "district_announcement" }
>;

/**
 * Materialize a new district_announcement thread addressed to every
 * persona holding any of the listed kinds. NOT idempotent: each call
 * spawns a fresh thread (unlike parent_cm_1to1, which is a per-student
 * singleton) — every announcement is its own conversation, identified
 * by its own thread row, so the inbox doesn't conflate two unrelated
 * announcements into one transcript.
 *
 * The audience is resolved against:
 *   - `roleGrants.list` (active role assignments at "now") — to enumerate
 *     every person holding each requested persona kind
 *   - the rights graph (for the audience-supplementary build, defensive)
 *
 * Each (thread, person) audience-resolution row is stamped with basis =
 * "system" — the persona-kind cohort isn't expressible as an edge
 * predicate (it's a role-table fact, not a graph fact), so the
 * projection's basis column carries the floor sentinel. The author is
 * always added to the audience even if their own kind isn't in
 * `audienceKinds` — otherwise an admin sending to guardians + teachers
 * loses visibility of the thread they just composed.
 */
export async function ensureDistrictAnnouncementThread(
  db: Database,
  services: MessagingServices,
  input: EnsureDistrictAnnouncementThreadInput,
): Promise<Thread> {
  const { audienceKinds, actingPersonId } = input;

  if (audienceKinds.length === 0) {
    // Floor: a district announcement with no cohort would materialize
    // a thread with zero recipients (the author would still see it via
    // the author-add below, but no one else). The composer's submit
    // gate refuses this upstream; this throw is the server-side floor
    // for a hand-crafted POST.
    throw new Error(
      "ensureDistrictAnnouncementThread: audienceKinds must include at least one persona kind.",
    );
  }

  const selector: DistrictAnnouncementAudienceSelector = {
    kind: "district_announcement",
    audienceKinds: [...audienceKinds],
  };

  // Create the thread first — district announcements aren't pinned to
  // a student or an IEP version, so both `studentId` and `iepVersionId`
  // are NULL. The createdByPersonId carries the authoring admin so the
  // inbox header + audit ledger can attribute it.
  const thread = await services.messages.createThread(db, {
    studentId: null,
    threadKind: "district_announcement",
    audienceSelector: selector,
    createdByPersonId: actingPersonId,
    iepVersionId: null,
    meetingId: null,
  });

  // Materialize the audience projection. Walk role_assignments active
  // at "now" to build the personasByKind map the resolver wants, then
  // hand it to resolveAudience for the canonical fanout. The author is
  // appended unconditionally so they never lose visibility of their
  // own thread.
  const personasByKind = await loadPersonasByKindForAnnouncement(
    db,
    services,
    audienceKinds,
  );
  const supplementary: AudienceSupplementary = { personasByKind };
  const memberIds = resolveAudience(selector, [], supplementary);
  memberIds.add(actingPersonId);

  const entries: { personId: string; basis: MessagingAudienceBasis }[] = [];
  for (const personId of memberIds) {
    entries.push({ personId, basis: "system" });
  }
  if (entries.length > 0) {
    await services.messages.setAudienceResolution(db, thread.id, entries);
  }

  return thread;
}

/**
 * Build the personasByKind map for a district_announcement fanout.
 * Reads active role_assignments via roleGrants.list (filtered to
 * activeOnly = true so an end-dated grant doesn't widen the cohort)
 * and folds each row into the kind → personIds map the resolver wants.
 *
 * Falls back to an empty map when the directory/roleGrants sub-services
 * aren't bound — keeps the helper testable from a minimal stub without
 * forcing every call-site to wire the full directory shape.
 */
async function loadPersonasByKindForAnnouncement(
  db: Database,
  services: MessagingServices,
  audienceKinds: PersonaKind[],
): Promise<ReadonlyMap<PersonaKind, ReadonlySet<string>>> {
  if (!services.roleGrants) return new Map();
  const grants = await services.roleGrants.list(db, { activeOnly: true });
  const byKind = new Map<PersonaKind, Set<string>>();
  const wanted = new Set(audienceKinds);
  for (const grant of grants) {
    if (!wanted.has(grant.role)) continue;
    let bucket = byKind.get(grant.role);
    if (!bucket) {
      bucket = new Set();
      byKind.set(grant.role, bucket);
    }
    bucket.add(grant.personId);
  }
  return byKind;
}

// ── reconcileThreadAudience ───────────────────────────────────────────

/**
 * Reconcile a thread's materialized audience projection against the
 * live rights graph. Diffs the current `thread_audience_resolutions`
 * rows against the set produced by re-resolving the thread's stored
 * `audience_selector`; inserts rows for newly-eligible personas (with
 * a derived basis tag) and removes rows for personas who no longer
 * resolve.
 *
 * Returns the delta counts so callers can log + emit audit summaries.
 *
 * Wired into the edge-mutation paths via `reconcileAfterEdgeChange`
 * (cycles 55, 61, 62 — all known plan_team-audience-affecting edge
 * writers in the mutation surface are covered):
 *
 *   - goal-created / goal-updated — RESPONSIBLE_FOR on a goal (cycle
 *     55). Knows the iepVersionId; reconciles that version's
 *     plan_team thread.
 *   - student-case-managed — CASE_MANAGES on a student (cycle 61).
 *     Knows the studentId; fans out across every plan_team thread
 *     for the student's IEP versions.
 *   - surrogate-appointed — GUARDIAN_OF on a student (cycle 62).
 *     Knows the studentId; fans out the same way.
 *
 * Other audience-relevant predicates (TEACHES, ENROLLED_IN,
 * PROVIDES_SERVICE_TO) are written only by seeds + integration
 * fixtures today, not by any application mutation. If a future
 * mutation starts writing one of those, wire it into this helper at
 * the call-site that owns the edge write.
 *
 * The auto-post thread-creation paths still materialize fresh on
 * thread create rather than going through reconcile.
 *
 * Audience-selector kinds outside the variants the helper knows about
 * fall back to a `system` basis tag for any new members (so reconciles
 * still work for staff_thread / district_announcement) — the
 * per-predicate basis attribution is best-effort and the projection
 * itself is the source of truth for "who can see this thread."
 */
export async function reconcileThreadAudience(
  db: Database,
  services: MessagingServices,
  threadId: string,
): Promise<ReconcileThreadAudienceResult> {
  const thread = await services.messages.findThreadById(db, threadId);
  if (!thread) return { added: 0, removed: 0 };

  // Recover the typed selector from the stored JSON. The audience
  // selector column is opaque at the SQL layer; we trust the row's
  // self-describing `kind` and let the resolver branch normally — a
  // malformed selector falls through to an empty set rather than a
  // throw, mirroring resolveAudience's defensive posture.
  const selector = thread.audienceSelector as unknown as AudienceSelector;

  // Build the supplementary maps the selector needs. We compose them
  // from the live edges + the thread row's denormalized keys; only
  // plan_team / formal_record_thread / parent_cm_1to1 need them today,
  // but the helper stays declarative for the rest of the variants.
  const edges = await services.rights.loadActiveEdges(db);
  const supplementary = buildReconcileSupplementary(edges, thread, selector);

  const liveSet = resolveAudience(selector, edges, supplementary);
  const existingRows =
    await services.messages.listAudienceResolutionsForThread(db, threadId);
  const existingSet = new Set<string>(existingRows.map((r) => r.personId));

  // Diff. Adds get a freshly-derived basis (per-predicate where the
  // helper knows the shape; "system" otherwise); removes are a hard
  // delete on the projection table.
  const added: string[] = [];
  const removed: string[] = [];
  for (const personId of liveSet) {
    if (!existingSet.has(personId)) added.push(personId);
  }
  for (const personId of existingSet) {
    if (!liveSet.has(personId)) removed.push(personId);
  }

  if (added.length > 0) {
    const entries: { personId: string; basis: MessagingAudienceBasis }[] =
      added.map((personId) => ({
        personId,
        basis: derivePlanTeamBasis(edges, selector, personId, supplementary),
      }));
    await services.messages.setAudienceResolution(db, threadId, entries);
  }
  if (removed.length > 0) {
    await services.messages.deleteAudienceResolutions(db, threadId, removed);
  }

  return { added: added.length, removed: removed.length };
}

// ── reconcileAfterEdgeChange ──────────────────────────────────────────

/**
 * High-level wire-in helper: given a rights-graph edge change that
 * affects who can see a plan_team thread (CASE_MANAGES,
 * PROVIDES_SERVICE_TO, TEACHES via ENROLLED_IN, GUARDIAN_OF, or any
 * RESPONSIBLE_FOR change on a goal/support/service-plan CONTAINed by a
 * version), look up every plan_team thread whose audience may have
 * shifted and reconcile each.
 *
 * Two branches:
 *
 *   - `iepVersionId` (most call-sites): goal create/update, supplement
 *     and service-plan upserts all know the affected iep_version
 *     directly. The helper resolves the plan_team thread via
 *     `findThreadByIepVersionAndKind` and reconciles it.
 *
 *   - `studentId` (CASE_MANAGES path): a CM reassignment shifts the
 *     plan_team audience on every open plan_team thread the student
 *     has. The helper fans out via `listPlanTeamThreadsForStudent` and
 *     reconciles each — typically one active IEP version, but the data
 *     helper walks every IEP the student has so a historical-but-still-
 *     open plan_team thread isn't stranded with a stale audience.
 *
 * If both keys are supplied, `iepVersionId` wins (the caller knows the
 * specific version) and the studentId fan-out is skipped.
 *
 * Best-effort by contract: the caller is expected to wrap this in a
 * try/catch — reconciliation failures should not roll back the edge
 * write that triggered them. The helper itself does not swallow
 * errors; surfacing them to the caller lets the caller decide whether
 * to log via DEBUG vs. let them bubble in test paths.
 */
export async function reconcileAfterEdgeChange(
  db: Database,
  services: MessagingServices,
  input: ReconcileAfterEdgeChangeInput,
): Promise<ReconcileAfterEdgeChangeResult> {
  const { iepVersionId, studentId } = input;

  if (iepVersionId) {
    const thread = await services.messages.findThreadByIepVersionAndKind(
      db,
      iepVersionId,
      "plan_team" satisfies MessagingThreadKind,
    );
    if (!thread) {
      // No plan_team thread has been materialized for this version
      // yet — the next ARD consensus / activation will materialize it
      // fresh and pick up the live audience at that point.
      return { threadsConsidered: 0, added: 0, removed: 0 };
    }

    const result = await reconcileThreadAudience(db, services, thread.id);
    return {
      threadsConsidered: 1,
      added: result.added,
      removed: result.removed,
    };
  }

  if (studentId) {
    // CASE_MANAGES (re)assignment path: fan out over every open
    // plan_team thread for the student's IEP versions. Usually one
    // thread; the helper walks them all so a stranded historical
    // thread still gets refreshed.
    const planTeamThreads =
      await services.messages.listPlanTeamThreadsForStudent(db, studentId);
    if (planTeamThreads.length === 0) {
      // The IEP hasn't been finalized yet (no plan_team materialized),
      // or the student has no IEP rows. Both are benign — the next ARD
      // consensus / activation will pick up the live audience.
      return { threadsConsidered: 0, added: 0, removed: 0 };
    }

    let added = 0;
    let removed = 0;
    for (const thread of planTeamThreads) {
      const result = await reconcileThreadAudience(db, services, thread.id);
      added += result.added;
      removed += result.removed;
    }
    return {
      threadsConsidered: planTeamThreads.length,
      added,
      removed,
    };
  }

  // Neither key supplied — nothing to do. Returning a zero-shape result
  // keeps the call-site contract uniform.
  return { threadsConsidered: 0, added: 0, removed: 0 };
}

// ── sendSystemMessage ─────────────────────────────────────────────────

/**
 * Writes a system-origin message into a thread. The body comes from
 * the pure renderer in @iep/domain/messaging; the related-event JSON
 * carries the structured payload for UI link-out + audit trail.
 *
 * No status / open-thread gate here — system messages bypass the
 * locked-for-formal-record refusal (per spec §5.2 "auto-posts still
 * allowed via a separate sendSystemMessage service path that bypasses
 * the open-status check"). The audience check IS still required for
 * read-fan-out and lives one level up at the call-site (the auto-post
 * trigger has already validated the thread by virtue of materializing
 * it from the same triggering event).
 */
export async function sendSystemMessage(
  db: Database,
  services: MessagingServices,
  input: SendSystemMessageInput,
): Promise<ThreadMessage> {
  const body = renderSystemMessageBody(input.payload, {
    audience: input.audience,
  });

  // The discriminator + payload land in `relatedEvent` so the UI can
  // render the event-verb eyebrow + artifact link-out off a single
  // JSON column. The renderer is responsible for the user-visible body.
  const relatedEvent: Record<string, unknown> = {
    kind: input.kind,
    payload: input.payload,
  };

  return services.messages.appendMessage(db, {
    threadId: input.threadId,
    senderPersonId: null,
    origin: "system",
    body,
    relatedEvent,
  });
}

// ── sendHumanMessage ──────────────────────────────────────────────────

/**
 * Writes a human-origin message into a thread on behalf of a composing
 * persona (parent reply, CM reply, specialist note, …).
 *
 * Three floors enforced here, in order:
 *   1. Body length in [HUMAN_MESSAGE_BODY_MIN, HUMAN_MESSAGE_BODY_MAX].
 *      The form-side textarea enforces the same; this is the server
 *      gate for a hand-crafted POST.
 *   2. Audience membership. The sender must appear in the materialized
 *      audience-resolution projection for this thread. The projection
 *      IS the read-allow set per messaging-spec §5.1; reusing it here
 *      means the write gate matches the read gate exactly (a persona
 *      who cannot see the thread cannot send into it). Refuses with a
 *      descriptive error otherwise so the action layer can surface it.
 *   3. Non-null senderPersonId. System auto-posts go through
 *      sendSystemMessage, which omits the sender; human composes must
 *      always carry one.
 *
 * Returns the inserted message. Callers wrap this in a transaction
 * shared with their audit emit (see messageSentMutation).
 */
export async function sendHumanMessage(
  db: Database,
  services: MessagingServices,
  input: SendHumanMessageInput,
): Promise<ThreadMessage> {
  const trimmedBody = input.body.trim();
  if (trimmedBody.length < HUMAN_MESSAGE_BODY_MIN) {
    throw new Error("Message body cannot be empty.");
  }
  if (trimmedBody.length > HUMAN_MESSAGE_BODY_MAX) {
    throw new Error(
      `Message body exceeds the ${HUMAN_MESSAGE_BODY_MAX}-character limit.`,
    );
  }
  if (!input.senderPersonId) {
    throw new Error("Human messages require a non-null sender.");
  }

  // Audience gate. The materialized projection is the same set the
  // read path queries; refusing a sender who isn't in it keeps the
  // write surface aligned with the read surface (no covert channel for
  // a persona who can't even open the thread to read it back).
  const inboxRows = await services.messages.listThreadsForPerson(
    db,
    input.senderPersonId,
    { limit: 500 },
  );
  const audienceMatch = inboxRows.find((row) => row.id === input.threadId);
  if (!audienceMatch) {
    throw new Error(
      "You cannot send messages into this thread — you are not in its audience.",
    );
  }

  return services.messages.appendMessage(db, {
    threadId: input.threadId,
    senderPersonId: input.senderPersonId,
    origin: "human",
    body: trimmedBody,
    relatedEvent: null,
  });
}

// ── listForPersona ────────────────────────────────────────────────────

/**
 * Inbox-list path. Returns one row per thread the persona has
 * audience-membership for, with the most-recent visible message + a
 * per-thread unread count folded in.
 *
 * No live-resolve here — the materialized projection IS the read
 * filter, recomputed on graph-edge changes by a later cycle. For
 * Phase 2 the only writer of `messaging_thread_audience_resolutions`
 * is ensureParentCmThread; the inbox is exact for those rows.
 */
export async function listForPersona(
  db: Database,
  services: MessagingServices,
  personId: string,
  options: ListForPersonaOptions = {},
): Promise<ThreadWithLastMessage[]> {
  const inboxRows = await services.messages.listThreadsForPerson(
    db,
    personId,
    options,
  );
  if (inboxRows.length === 0) return [];

  const threadIds = inboxRows.map((r) => r.id);
  const unreadByThread = await services.messages.countUnreadInThreadsForPerson(
    db,
    threadIds,
    personId,
  );

  // Fetch one most-recent message per thread. We accept the N+1 here
  // for Phase 2 — caseloads are bounded and the inbox is paginated;
  // when the surface lights up a `lastMessage` denorm on the thread
  // row removes the per-row read.
  const rows: ThreadWithLastMessage[] = [];
  for (const inboxRow of inboxRows) {
    const recent = await services.messages.listMessagesInThread(db, inboxRow.id, {
      limit: 1,
    });
    const { basis, audienceGrantedAt, ...thread } = inboxRow;
    rows.push({
      thread,
      basis,
      audienceGrantedAt,
      lastMessage: recent[0] ?? null,
      unreadCount: unreadByThread.get(inboxRow.id) ?? 0,
    });
  }
  return rows;
}

// ── getThreadForPersona ───────────────────────────────────────────────

/**
 * Thread-detail path. Returns the thread + every message, but only if
 * the persona is in the materialized audience projection. Returns
 * `null` for both "not found" and "not authorized" so the caller can
 * fold both into one 404 — the spec's read-floor is "if you're not in
 * the audience you can't even confirm the thread exists."
 *
 * Access check is a single SQL round-trip via
 * `messagesQueries.findThreadForPersona` — an indexed lookup on
 * (thread_id, person_id) against the materialized audience projection.
 * The earlier shim issued `listThreadsForPerson({ limit: 500 })` and
 * `.find(...)` over the result, which silently 404'd on any thread
 * past the 500-inbox-row ceiling for high-caseload personas
 * (large-roster CMs, admins, auditors).
 */
export async function getThreadForPersona(
  db: Database,
  services: MessagingServices,
  threadId: string,
  personId: string,
): Promise<ThreadWithMessages | null> {
  const match = await services.messages.findThreadForPersona(
    db,
    threadId,
    personId,
  );
  if (!match) return null;

  const messages = await services.messages.listMessagesInThread(db, threadId, {
    limit: 200,
  });
  const { basis, audienceGrantedAt, ...thread } = match;
  return { thread, basis, audienceGrantedAt, messages };
}

// ── Internal: audience materialization ────────────────────────────────

/**
 * Resolve the parent_cm_1to1 audience selector against the live graph
 * and seed `messaging_thread_audience_resolutions`. Each entry carries
 * a `basis` tag mirroring the edge predicate that justifies access —
 * guardians get `guardian_of`, case managers get `case_manages`, the
 * acting persona (if not already covered) falls back to `system`.
 */
async function materializeParentCmAudience(
  db: Database,
  services: MessagingServices,
  threadId: string,
  studentId: string,
): Promise<void> {
  const edges = await services.rights.loadActiveEdges(db);

  // Resolve the audience set first so the call is one-pass over edges.
  const memberIds = resolveAudience(
    { kind: "parent_cm_1to1", studentId },
    edges,
  );
  if (memberIds.size === 0) return;

  // The basis per member is recovered by re-walking the predicates —
  // cheap (two scans of an already-loaded list) and avoids changing
  // the resolveAudience signature to leak per-member provenance.
  const guardianIds = new Set<string>();
  const caseManagerIds = new Set<string>();
  for (const edge of edges) {
    if (
      edge.subjectKind !== "person" ||
      edge.objectKind !== "student" ||
      edge.objectId !== studentId
    ) {
      continue;
    }
    if (edge.predicate === "GUARDIAN_OF") guardianIds.add(edge.subjectId);
    else if (edge.predicate === "CASE_MANAGES")
      caseManagerIds.add(edge.subjectId);
  }

  const entries: { personId: string; basis: MessagingAudienceBasis }[] = [];
  for (const personId of memberIds) {
    let basis: MessagingAudienceBasis;
    if (guardianIds.has(personId)) basis = "guardian_of";
    else if (caseManagerIds.has(personId)) basis = "case_manages";
    else basis = "system";
    entries.push({ personId, basis });
  }

  await services.messages.setAudienceResolution(db, threadId, entries);
}

// ── Internal: plan-team supplementary build ───────────────────────────

/**
 * Build the AudienceSupplementary map the plan_team resolver wants.
 * The graph carries the version → student fold via HAS_ACTIVE_IEP; we
 * pre-resolve it here so the resolver call is one-pass. Additional
 * structural facts (evaluations, meetings, incidents) aren't needed for
 * a pure plan_team selector — they layer in when other thread kinds
 * adopt the same supplementary builder.
 */
function buildPlanTeamSupplementary(
  edges: ReadonlyArray<GraphEdge>,
  iepVersionId: string,
): AudienceSupplementary {
  const studentByIepVersion = new Map<string, string>();
  for (const e of edges) {
    if (
      e.predicate === "HAS_ACTIVE_IEP" &&
      e.subjectKind === "student" &&
      e.objectKind === "iep_version" &&
      e.objectId === iepVersionId
    ) {
      studentByIepVersion.set(iepVersionId, e.subjectId);
      break;
    }
  }
  return { studentByIepVersion };
}

/**
 * Resolve the plan_team audience selector against the live graph and
 * seed `messaging_thread_audience_resolutions`. Each entry carries a
 * `basis` tag mirroring the edge predicate that justifies access:
 *   - guardian_of   for GUARDIAN_OF on the student
 *   - case_manages  for CASE_MANAGES on the student
 *   - serves        for PROVIDES_SERVICE_TO on the student
 *   - teaches       for TEACHES on a section the student is ENROLLED_IN
 *   - responsible_for for RESPONSIBLE_FOR on a goal/support/service_plan
 *                     CONTAINed by the version
 *   - system        for any audience member not covered by an edge
 *                   predicate (defensive — shouldn't fire on plan_team
 *                   today but keeps the projection complete).
 */
async function materializePlanTeamAudience(
  db: Database,
  services: MessagingServices,
  threadId: string,
  selector: PlanTeamAudienceSelector,
  edges: ReadonlyArray<GraphEdge>,
  supplementary: AudienceSupplementary,
): Promise<void> {
  const memberIds = resolveAudience(selector, edges, supplementary);
  if (memberIds.size === 0) return;

  const studentId =
    supplementary.studentByIepVersion?.get(selector.iepVersionId) ?? null;

  const entries: { personId: string; basis: MessagingAudienceBasis }[] = [];
  for (const personId of memberIds) {
    entries.push({
      personId,
      basis: derivePlanTeamBasisForStudent(
        edges,
        studentId,
        selector.iepVersionId,
        personId,
      ),
    });
  }

  await services.messages.setAudienceResolution(db, threadId, entries);
}

/**
 * Inner basis-derivation for a plan_team member. Walks the live edges
 * once and returns the predicate that justifies the membership.
 * Resolution order matches the spec's "primary basis wins" rule:
 *   guardian_of > case_manages > teaches > serves > responsible_for
 * (a guardian who is also a co-teacher on another section still
 * surfaces as guardian_of, which is the family-facing voice the UI
 * keys on for the audience pill).
 */
function derivePlanTeamBasisForStudent(
  edges: ReadonlyArray<GraphEdge>,
  studentId: string | null,
  iepVersionId: string,
  personId: string,
): MessagingAudienceBasis {
  if (studentId) {
    for (const e of edges) {
      if (
        e.subjectKind === "person" &&
        e.subjectId === personId &&
        e.objectKind === "student" &&
        e.objectId === studentId
      ) {
        if (e.predicate === "GUARDIAN_OF") return "guardian_of";
        if (e.predicate === "CASE_MANAGES") return "case_manages";
        if (e.predicate === "PROVIDES_SERVICE_TO") return "serves";
      }
    }
    // teaches — via ENROLLED_IN → section. Collect the student's
    // sections first, then check if this person TEACHES one of them.
    const sectionIds = new Set<string>();
    for (const e of edges) {
      if (
        e.predicate === "ENROLLED_IN" &&
        e.subjectKind === "student" &&
        e.subjectId === studentId &&
        e.objectKind === "section"
      ) {
        sectionIds.add(e.objectId);
      }
    }
    if (sectionIds.size > 0) {
      for (const e of edges) {
        if (
          e.predicate === "TEACHES" &&
          e.subjectKind === "person" &&
          e.subjectId === personId &&
          e.objectKind === "section" &&
          sectionIds.has(e.objectId)
        ) {
          return "teaches";
        }
      }
    }
  }
  // responsible_for — via CONTAINS on the version. Collect the
  // contained obligation keys (kind:id) and check if this person has a
  // RESPONSIBLE_FOR edge landing on any of them.
  const containedKeys = new Set<string>();
  for (const e of edges) {
    if (
      e.predicate === "CONTAINS" &&
      e.subjectKind === "iep_version" &&
      e.subjectId === iepVersionId
    ) {
      containedKeys.add(`${e.objectKind}:${e.objectId}`);
    }
  }
  if (containedKeys.size > 0) {
    for (const e of edges) {
      if (
        e.predicate === "RESPONSIBLE_FOR" &&
        e.subjectKind === "person" &&
        e.subjectId === personId &&
        containedKeys.has(`${e.objectKind}:${e.objectId}`)
      ) {
        return "responsible_for";
      }
    }
  }
  return "system";
}

// ── Internal: reconcile supplementary + basis fallbacks ───────────────

/**
 * Build the supplementary map a reconcile pass needs. We branch on the
 * stored selector kind and fill only the maps that selector consumes.
 * Other selector variants fall through to an empty supplementary —
 * resolveAudience is defensive about missing maps.
 */
function buildReconcileSupplementary(
  edges: ReadonlyArray<GraphEdge>,
  thread: { iepVersionId: string | null },
  selector: AudienceSelector,
): AudienceSupplementary {
  if (selector.kind === "plan_team" || selector.kind === "formal_record_thread") {
    return buildPlanTeamSupplementary(edges, selector.iepVersionId);
  }
  // Defensive fallback: use the thread's denormalized iepVersionId if
  // the selector itself doesn't carry one. parent_cm_1to1 + most other
  // variants don't need supplementary at all.
  if (thread.iepVersionId) {
    return buildPlanTeamSupplementary(edges, thread.iepVersionId);
  }
  return {};
}

/**
 * Derive the basis tag for a single (selector, person) pair on a
 * reconcile add. Delegates to the per-kind helper when the helper
 * knows the shape; otherwise returns "system" — the projection itself
 * is the source of truth, the basis is metadata.
 */
function derivePlanTeamBasis(
  edges: ReadonlyArray<GraphEdge>,
  selector: AudienceSelector,
  personId: string,
  supplementary: AudienceSupplementary,
): MessagingAudienceBasis {
  if (selector.kind === "plan_team" || selector.kind === "formal_record_thread") {
    const studentId =
      supplementary.studentByIepVersion?.get(selector.iepVersionId) ?? null;
    return derivePlanTeamBasisForStudent(
      edges,
      studentId,
      selector.iepVersionId,
      personId,
    );
  }
  if (selector.kind === "parent_cm_1to1") {
    for (const e of edges) {
      if (
        e.subjectKind === "person" &&
        e.subjectId === personId &&
        e.objectKind === "student" &&
        e.objectId === selector.studentId
      ) {
        if (e.predicate === "GUARDIAN_OF") return "guardian_of";
        if (e.predicate === "CASE_MANAGES") return "case_manages";
      }
    }
  }
  return "system";
}
