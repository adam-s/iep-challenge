/**
 * The caseload tRPC router — a single read: `list` returns the signed-in
 * principal's assembled caseload (spine + contributor cells). Built inside
 * `registerInit` so it closes over the injected services + the live contributor
 * array. `protectedProcedure` requires `ctx.principal` (identity); the per-matter
 * access gate lives in `assembleCaseload`.
 *
 * The exported `CaseloadRouter` TYPE is what the frontend tRPC client imports
 * (type-only) for end-to-end typing.
 */
import { randomUUID } from "node:crypto";
import {
  router,
  protectedProcedure,
  TRPCError,
  type AuditorService,
  type DeadlinesService,
  type Policy,
  type Principal,
} from "@keystone/backend-plugin-api";
import { STAFF_KINDS } from "@keystone/plugin-messages-core-backend";
import type { WorkflowService } from "@keystone/plugin-workflow-backend";
import type { DocumentService } from "@keystone/plugin-document-backend";
import { matterCreatePolicy, matterReadPolicy, type Matter } from "@keystone/plugin-matter-common";
import { documentReadPolicy } from "@keystone/plugin-document-common";
import {
  AddCollaboratorInput,
  ARD_WORKFLOW_TYPE,
  AddGuardianInput,
  collaboratorGrantPolicy,
  CreatePersonInput,
  CreateStudentInput,
  RemoveGuardianInput,
  UpdateGuardianInput,
  UpdateStudentInput,
  AOM_CLOCK,
  CASELOAD_TOPIC,
  MILESTONES_CHANNEL,
  TRANSITION_CLOCK,
  type ComplianceDeadlineRow,
  diffSnapshots,
  DocumentDiffInput,
  DocumentIdInput,
  IEP_DOC_TYPE,
  isDocumentOfRecord,
  KIND_TO_PREDICATE,
  ListPeopleInput,
  MatterIdInput,
  peopleAdminPolicy,
  RemoveCollaboratorInput,
  reviewDeadline,
  UpdatePersonInput,
  type CaseloadRow,
  type CollaboratorView,
  type CreateStudentResult,
  type GuardianCandidate,
  type GuardianFieldsInput,
  type GuardianView,
  type StudentDetailView,
  type PeoplePageView,
  type Person,
  type DeadlineView,
  type DocumentDiffView,
  type DocumentRecordView,
  type DocumentVersionView,
  type WorkflowSignatureView,
  type WorkflowTreeNode,
} from "@keystone/plugin-caseload-common";
import { DirectoryPredicate } from "@keystone/plugin-directory-common";
import { assembleCaseload, type AssembleCaseloadDeps } from "./service.js";
import { buildWorkflowTree } from "./workflowTree.js";

/** The router closes over the deps `assembleCaseload` needs, plus an auditor + the workflow + document services. */
export type CaseloadRouterDeps = AssembleCaseloadDeps & {
  readonly auditor: AuditorService;
  readonly workflows: WorkflowService;
  readonly documents: DocumentService;
  readonly deadlines: DeadlinesService;
};

export function createCaseloadRouter(deps: CaseloadRouterDeps) {
  const enforce = (policy: Policy, target: Readonly<Record<string, unknown>>, principal: Principal): void => {
    const decision = deps.accessControl.canPerform(policy, target, principal, deps.directory.edgesForSubject(principal.id));
    if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
  };

  /** The matter team = active directory edges pointing at the matter, EXCEPT guardians
   * (the family is managed in its own surface — see guardianRoster). Names are resolved
   * from the People registry (falling back to the id for an unregistered subject). */
  const roster = (matterId: string): readonly CollaboratorView[] => {
    const edges = deps.directory.edgesForObject(matterId).filter((e) => e.predicate !== DirectoryPredicate.GUARDIAN_OF);
    const byId = new Map(deps.directory.getPeople(edges.map((e) => e.subject)).map((p) => [p.id, p]));
    return edges.map((e) => ({ personId: e.subject, displayName: byId.get(e.subject)?.displayName ?? e.subject, predicate: e.predicate }));
  };

  /** A demographic value from the identifiers blob: a non-empty string, else null. */
  const idStr = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
  /** Project a matter to the student's identity + demographics (name = the matter title). */
  const studentDetail = (matter: Matter): StudentDetailView => ({
    matterId: matter.id,
    name: matter.title,
    grade: idStr(matter.identifiers["grade"]),
    dateOfBirth: idStr(matter.identifiers["dateOfBirth"]),
    studentId: idStr(matter.identifiers["studentId"]),
  });

  /** The matter's guardians = active GUARDIAN_OF edges, enriched with person identity + the relationship. */
  const guardianRoster = (matterId: string): readonly GuardianView[] => {
    const edges = deps.directory.relationshipsForObject(matterId).filter((e) => e.predicate === DirectoryPredicate.GUARDIAN_OF);
    const byId = new Map(deps.directory.getPeople(edges.map((e) => e.subject)).map((p) => [p.id, p]));
    return edges.map((e) => {
      const person = byId.get(e.subject);
      return {
        personId: e.subject,
        displayName: person?.displayName ?? e.subject,
        email: person?.email ?? null,
        since: e.startAt,
        ...(e.attributes.relationship !== undefined ? { relationship: e.attributes.relationship } : {}),
      };
    });
  };

  /** Attach a guardian (existing person reused, or a new family person) to a matter,
   * with their relationship on the edge. Idempotent on (person, matter). Shared by
   * createStudent + addGuardian. Throws BAD_REQUEST for an unknown personId. */
  const attachGuardian = (matterId: string, g: GuardianFieldsInput, grantedBy: string): void => {
    let personId: string;
    let reused: boolean;
    if (g.personId !== undefined) {
      if (deps.directory.getPerson(g.personId) === undefined) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "unknown guardian person" });
      }
      personId = g.personId;
      reused = true;
    } else {
      const person = deps.directory.createPerson({
        displayName: g.displayName ?? "",
        kind: "family",
        email: g.email !== undefined && g.email !== "" ? g.email : null,
      });
      personId = person.id;
      reused = false;
    }
    if (!deps.directory.hasEdge(DirectoryPredicate.GUARDIAN_OF, personId, matterId)) {
      deps.directory.addEdge({
        predicate: DirectoryPredicate.GUARDIAN_OF,
        subject: personId,
        object: matterId,
        grantedBy,
        attributes: { relationship: g.relationship },
      });
    }
    deps.auditor.emit({ channel: "caseload", action: "guardian_added", principalId: grantedBy, targetId: matterId, payload: { personId, relationship: g.relationship, reused } });
  };

  return router({
    list: protectedProcedure.query(({ ctx }): readonly CaseloadRow[] => assembleCaseload(deps, ctx.principal)),

    // ── Collaborators (matter team) — read for anyone on the matter, write for grantors ──
    listCollaborators: protectedProcedure.input(MatterIdInput).query(({ ctx, input }): readonly CollaboratorView[] => {
      enforce(matterReadPolicy, { matterId: input.matterId }, ctx.principal);
      return roster(input.matterId);
    }),

    // The matter's workflows as a StateTimeline tree (what has happened + what's
    // next). The ARD's signature-collection step carries the IEP's signature roster
    // — the gate before "In effect" — so the timeline shows who has signed and who
    // is still pending at a glance.
    workflowTree: protectedProcedure.input(MatterIdInput).query(({ ctx, input }): readonly WorkflowTreeNode[] => {
      enforce(matterReadPolicy, { matterId: input.matterId }, ctx.principal);
      const workflows = deps.workflows.listWorkflowsForMatter(input.matterId);
      // The matter's IEP signatures, attached to each ARD's signing step. (One IEP
      // of record per matter; the builder only consumes these on adjourned_recording.)
      const iep = deps.documents.listDocumentsForMatter(input.matterId).find((d) => d.type === IEP_DOC_TYPE);
      const sigsByWorkflow = new Map<string, readonly WorkflowSignatureView[]>();
      const deadlinesByWorkflow = new Map<string, DeadlineView>();
      if (iep !== undefined) {
        const rawSigs = deps.documents.listSignaturesForDocument(iep.id);
        const sigs: readonly WorkflowSignatureView[] = rawSigs.map((s) => ({
          partyId: s.partyId,
          role: s.role,
          // VALIDLY signed — a stale act no longer binds (mirrors iep.allSigned).
          signed: s.signedAt !== null && !s.stale,
          posture: s.posture,
          signedVersionN: s.signedVersionN,
          stale: s.stale,
        }));
        // An IN-FORCE IEP carries the next annual-review deadline, anchored to its
        // effective date = the latest signature (the execution date, §300.324(b)).
        const signedDates = rawSigs.map((s) => s.signedAt).filter((d): d is string => d !== null);
        const effective = signedDates.length > 0 ? signedDates.reduce((a, b) => (a > b ? a : b)) : undefined;
        const deadline = iep.state === "active" && effective !== undefined ? reviewDeadline(effective, new Date().toISOString()) : undefined;
        for (const wf of workflows) {
          if (wf.type !== ARD_WORKFLOW_TYPE) continue;
          if (sigs.length > 0) sigsByWorkflow.set(wf.id, sigs);
          // The deadline rides only on the IN-FORCE ARD (state active), not a
          // superseded prior cycle — there's one annual-review clock, the current one.
          if (deadline !== undefined && wf.state === "active") deadlinesByWorkflow.set(wf.id, deadline);
        }
      }
      return buildWorkflowTree(workflows, sigsByWorkflow, deadlinesByWorkflow);
    }),

    // The matter's DOCUMENTS OF RECORD (the IEP + PWN + notices) for the Files tab.
    // Each document is independently FERPA-gated by documentReadPolicy (the same
    // per-document gate iep.getIep uses) — so a family persona sees only the
    // documents in a post-share state, never a draft. The matter-read check is the
    // coarse outer gate; the per-document filter is the authoritative one.
    documents: protectedProcedure.input(MatterIdInput).query(({ ctx, input }): readonly DocumentRecordView[] => {
      enforce(matterReadPolicy, { matterId: input.matterId }, ctx.principal);
      const edges = deps.directory.edgesForSubject(ctx.principal.id);
      return deps.documents
        .listDocumentsForMatter(input.matterId)
        .filter((doc) => isDocumentOfRecord(doc.type))
        .filter(
          (doc) =>
            deps.accessControl.canPerform(
              documentReadPolicy,
              { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state },
              ctx.principal,
              edges,
            ).allowed,
        )
        .map((doc) => ({
          id: doc.id,
          type: doc.type,
          title: doc.title,
          authorPartyId: doc.authorPartyId,
          state: doc.state,
          updatedAt: doc.updatedAt,
        }));
    }),

    // One document's version history (the per-document History view) — the
    // append-only content-revision chain, oldest-first. FERPA-gated on the
    // document itself (the SAME documentReadPolicy as the list), so a family
    // persona can read the history only of a document they may read at all — and
    // never of a non-record document. Tells the history; never ships the snapshot
    // (no diff yet — §6.6). NOT_FOUND for a missing or non-record document.
    documentHistory: protectedProcedure.input(DocumentIdInput).query(({ ctx, input }): readonly DocumentVersionView[] => {
      const doc = deps.documents.getDocument(input.documentId);
      if (doc === undefined || !isDocumentOfRecord(doc.type)) {
        throw new TRPCError({ code: "NOT_FOUND", message: `document "${input.documentId}" not found` });
      }
      const decision = deps.accessControl.canPerform(
        documentReadPolicy,
        { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      return deps.documents.listVersionsForDocument(input.documentId).map((v) => ({
        versionN: v.versionN,
        changeSummary: v.changeSummary,
        createdByPartyId: v.createdByPartyId,
        createdAt: v.createdAt,
      }));
    }),

    // One version's DIFF against its immediate predecessor (the redline). Now that
    // real snapshots exist (slice b), this is a TRUTHFUL diff over committed
    // content — the step that lifts iep-as-pr §6.6. Same FERPA gate + record-only
    // rule as the history. NOT_FOUND if the document or the version is absent.
    documentDiff: protectedProcedure.input(DocumentDiffInput).query(({ ctx, input }): DocumentDiffView => {
      const doc = deps.documents.getDocument(input.documentId);
      if (doc === undefined || !isDocumentOfRecord(doc.type)) {
        throw new TRPCError({ code: "NOT_FOUND", message: `document "${input.documentId}" not found` });
      }
      const decision = deps.accessControl.canPerform(
        documentReadPolicy,
        { authorPartyId: doc.authorPartyId, matterId: doc.matterId, state: doc.state },
        ctx.principal,
        deps.directory.edgesForSubject(ctx.principal.id),
      );
      if (!decision.allowed) throw new TRPCError({ code: "FORBIDDEN", message: decision.reason ?? "denied" });
      const versions = deps.documents.listVersionsForDocument(input.documentId); // asc versionN
      const target = versions.find((v) => v.versionN === input.versionN);
      if (target === undefined) {
        throw new TRPCError({ code: "NOT_FOUND", message: `version ${String(input.versionN)} not found` });
      }
      // The predecessor is the version immediately before this one in the chain
      // (creation version v1 has no base → an empty redline, "initial content").
      const base = versions.filter((v) => v.versionN < target.versionN).at(-1);
      return {
        versionN: target.versionN,
        baseVersionN: base?.versionN ?? null,
        fields: diffSnapshots(base?.snapshot, target.snapshot),
      };
    }),

    // ── People registry (admin) ──────────────────────────────────────────────────
    // The directory owns the Person entity; these CRUD endpoints ride the caseload
    // router (option A) and are gated to administrators (people.admin) — a global
    // registry, no matter edge. Delete is SOFT (updatePerson active:false): people
    // are referenced by edges + history, never hard-removed.
    listPeople: protectedProcedure.input(ListPeopleInput).query(({ ctx, input }): PeoplePageView => {
      enforce(peopleAdminPolicy, {}, ctx.principal);
      const { people, total } = deps.directory.listPeople(input.page, input.pageSize);
      return { people, total, page: input.page, pageSize: input.pageSize };
    }),

    createPerson: protectedProcedure.input(CreatePersonInput).mutation(({ ctx, input }): Person => {
      enforce(peopleAdminPolicy, {}, ctx.principal);
      const person = deps.directory.createPerson({
        displayName: input.displayName,
        kind: input.kind,
        email: input.email !== undefined && input.email !== "" ? input.email : null,
      });
      deps.auditor.emit({ channel: "caseload", action: "person_created", principalId: ctx.principal.id, targetId: person.id, payload: { kind: person.kind } });
      return person;
    }),

    updatePerson: protectedProcedure.input(UpdatePersonInput).mutation(({ ctx, input }): Person => {
      enforce(peopleAdminPolicy, {}, ctx.principal);
      const updated = deps.directory.updatePerson(input.id, {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        ...(input.email !== undefined ? { email: input.email === "" ? null : input.email } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      });
      if (updated === undefined) throw new TRPCError({ code: "NOT_FOUND", message: `person "${input.id}" not found` });
      deps.auditor.emit({ channel: "caseload", action: "person_updated", principalId: ctx.principal.id, targetId: input.id, payload: { active: updated.active } });
      return updated;
    }),

    // ── Create a student (open a new case) ──────────────────────────────────────
    // The first thing in a student's life: getting added. A role-gated mutation
    // (admin | case manager) that mints a matter and wires the creator onto it by
    // their role, so it lands on their caseload at once. The guardian (when given)
    // is created as a NEW family person + a GUARDIAN_OF edge carrying the
    // relationship attribute (editable later); the journey can't move without one.
    createStudent: protectedProcedure.input(CreateStudentInput).mutation(({ ctx, input }): CreateStudentResult => {
      enforce(matterCreatePolicy, {}, ctx.principal);
      const matterId = randomUUID();
      // type "iep" — the matter is a student's special-ed case (matches the seed).
      deps.matter.createMatter({ id: matterId, type: "iep", title: input.name });
      // Wire the creator onto the case by their role (case_manager → CASE_MANAGES) so
      // they can see it immediately. An administrator (blanket access, no mapped
      // predicate) creates teamless and assigns a case manager from Collaborators.
      const predicate = KIND_TO_PREDICATE[ctx.principal.kind];
      if (predicate !== undefined) {
        deps.directory.addEdge({ predicate, subject: ctx.principal.id, object: matterId, grantedBy: ctx.principal.id });
      }
      deps.auditor.emit({ channel: "caseload", action: "matter_created", principalId: ctx.principal.id, targetId: matterId, payload: { name: input.name } });

      if (input.guardian !== undefined) attachGuardian(matterId, input.guardian, ctx.principal.id);
      return { matterId };
    }),

    // The pickable existing guardians for the intake typeahead — active family
    // people. Same gate as createStudent (admin | case manager). (Prototype: all
    // family people are visible; production would scope to the user's building.)
    listGuardianCandidates: protectedProcedure.query(({ ctx }): readonly GuardianCandidate[] => {
      enforce(matterCreatePolicy, {}, ctx.principal);
      return deps.directory.listActivePeopleByKind("family").map((p) => ({ id: p.id, displayName: p.displayName, email: p.email }));
    }),

    // ── The family (guardians) on a case — read for the team, manage for grantors. ──
    listGuardians: protectedProcedure.input(MatterIdInput).query(({ ctx, input }): readonly GuardianView[] => {
      enforce(matterReadPolicy, { matterId: input.matterId }, ctx.principal);
      return guardianRoster(input.matterId);
    }),

    addGuardian: protectedProcedure.input(AddGuardianInput).mutation(({ ctx, input }): readonly GuardianView[] => {
      enforce(collaboratorGrantPolicy, { matterId: input.matterId }, ctx.principal);
      attachGuardian(input.matterId, input, ctx.principal.id);
      return guardianRoster(input.matterId);
    }),

    updateGuardianRelationship: protectedProcedure.input(UpdateGuardianInput).mutation(({ ctx, input }): readonly GuardianView[] => {
      enforce(collaboratorGrantPolicy, { matterId: input.matterId }, ctx.principal);
      const changed = deps.directory.updateEdgeAttributes(DirectoryPredicate.GUARDIAN_OF, input.personId, input.matterId, { relationship: input.relationship });
      if (changed === 0) throw new TRPCError({ code: "NOT_FOUND", message: "no active guardianship to update" });
      deps.auditor.emit({ channel: "caseload", action: "guardian_relationship_updated", principalId: ctx.principal.id, targetId: input.matterId, payload: { personId: input.personId, relationship: input.relationship } });
      return guardianRoster(input.matterId);
    }),

    removeGuardian: protectedProcedure.input(RemoveGuardianInput).mutation(({ ctx, input }): readonly GuardianView[] => {
      enforce(collaboratorGrantPolicy, { matterId: input.matterId }, ctx.principal);
      deps.directory.endEdge(DirectoryPredicate.GUARDIAN_OF, input.personId, input.matterId);
      deps.auditor.emit({ channel: "caseload", action: "guardian_removed", principalId: ctx.principal.id, targetId: input.matterId, payload: { personId: input.personId } });
      return guardianRoster(input.matterId);
    }),

    // ── The student's identity + demographics (Detail tab) — read for the team, edit for grantors. ──
    getStudent: protectedProcedure.input(MatterIdInput).query(({ ctx, input }): StudentDetailView => {
      enforce(matterReadPolicy, { matterId: input.matterId }, ctx.principal);
      const matter = deps.matter.getMatter(input.matterId);
      if (matter === undefined) throw new TRPCError({ code: "NOT_FOUND", message: "no such student" });
      return studentDetail(matter);
    }),

    updateStudent: protectedProcedure.input(UpdateStudentInput).mutation(({ ctx, input }): StudentDetailView => {
      enforce(collaboratorGrantPolicy, { matterId: input.matterId }, ctx.principal);
      const matter = deps.matter.getMatter(input.matterId);
      if (matter === undefined) throw new TRPCError({ code: "NOT_FOUND", message: "no such student" });
      // MERGE the given demographics into the identifiers blob (patch, not replace).
      const next: Record<string, unknown> = { ...matter.identifiers };
      if (input.grade !== undefined) next["grade"] = input.grade;
      if (input.dateOfBirth !== undefined) next["dateOfBirth"] = input.dateOfBirth;
      if (input.studentId !== undefined) next["studentId"] = input.studentId;
      const updated = deps.matter.updateIdentifiers(input.matterId, next) ?? matter;
      // AGE-DRIVEN clocks (P7d, pure P2 consumers): a recorded birthdate arms the
      // two statutory milestones — flag-only (Q1 philosophy), family-visible.
      // A corrected DOB re-arms PENDING rows (arm() never touches history);
      // already-past milestones don't arm (the team is past that bridge).
      if (input.dateOfBirth !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth)) {
        const dob = new Date(`${input.dateOfBirth}T00:00:00.000Z`);
        const atAge = (years: number): string => {
          const d = new Date(dob);
          d.setUTCFullYear(d.getUTCFullYear() + years);
          return d.toISOString();
        };
        const nowIso = new Date().toISOString();
        const milestones = [
          {
            clockId: TRANSITION_CLOCK,
            dueAt: atAge(13), // the annual review BEFORE 14 must adopt transition
            notice: {
              title: "Transition planning is due before age 14",
              detail: "The next annual review must add postsecondary goals",
              visibility: "family" as const,
            },
          },
          {
            clockId: AOM_CLOCK,
            dueAt: atAge(17), // §300.320(c): notice not later than one year before 18
            notice: {
              title: "Rights transfer at 18 — notice due",
              detail: "The IEP must state that rights transfer to the student at the age of majority",
              visibility: "family" as const,
            },
          },
        ];
        for (const m of milestones) {
          if (m.dueAt <= nowIso) continue;
          deps.deadlines.arm({ targetId: input.matterId, clockId: m.clockId, channel: MILESTONES_CHANNEL, dueAt: m.dueAt, topic: CASELOAD_TOPIC, notice: m.notice });
        }
      }
      deps.auditor.emit({ channel: "caseload", action: "student_updated", principalId: ctx.principal.id, targetId: input.matterId, payload: { fields: Object.keys(input).filter((k) => k !== "matterId") } });
      return studentDetail(updated);
    }),

    /**
     * The COMPLIANCE ROLLUP (P7c): every pending clock across the matters this
     * principal can read, due-soonest first — the district's "what needs doing"
     * view over deadlines-as-data (no recomputation; the table IS the answer).
     * Per-clock visibility holds: a non-staff viewer sees family-visible
     * notices only (same allowlist direction as the timeline).
     */
    complianceDeadlines: protectedProcedure.query(({ ctx }): readonly ComplianceDeadlineRow[] => {
      const rows = assembleCaseload(deps, ctx.principal);
      if (rows.length === 0) return [];
      const nameOf = new Map(rows.map((r) => [r.matterId, r.studentName]));
      const matterIds = rows.map((r) => r.matterId);
      const workflowsByMatter = deps.workflows.listWorkflowsForMatters(matterIds);
      const matterOfTarget = new Map<string, string>();
      for (const id of matterIds) {
        matterOfTarget.set(id, id);
        for (const w of workflowsByMatter.get(id) ?? []) matterOfTarget.set(w.id, id);
      }
      const familyView = !STAFF_KINDS.has(ctx.principal.kind);
      const now = new Date().toISOString();
      return deps.deadlines
        .listForTargets([...matterOfTarget.keys()])
        .filter((d) => d.satisfiedAt === null && d.firedAt === null)
        .filter((d) => !familyView || d.notice.visibility === "family")
        .map((d) => {
          const matterId = matterOfTarget.get(d.targetId) ?? d.targetId;
          return {
            matterId,
            studentName: nameOf.get(matterId) ?? matterId,
            clockId: d.clockId,
            dueAt: d.dueAt,
            title: d.notice.title,
            overdue: d.dueAt <= now,
          };
        })
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.matterId.localeCompare(b.matterId));
    }),

    addCollaborator: protectedProcedure.input(AddCollaboratorInput).mutation(({ ctx, input }): readonly CollaboratorView[] => {
      enforce(collaboratorGrantPolicy, { matterId: input.matterId }, ctx.principal);
      const predicate = KIND_TO_PREDICATE[input.kind];
      if (predicate === undefined) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `kind "${input.kind}" cannot be a collaborator` });
      }
      // Collaborators are STAFF. A guardian/student is a distinct party with its own
      // surface (addGuardian) — keep the two from drifting into two edit paths.
      if (predicate === DirectoryPredicate.GUARDIAN_OF || predicate === DirectoryPredicate.IS_STUDENT) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `kind "${input.kind}" is not a collaborator (use the family/student flow)` });
      }
      // Idempotent: skip if the edge already exists (else a duplicate row keeps granting).
      if (!deps.directory.hasEdge(predicate, input.personId, input.matterId)) {
        deps.directory.addEdge({ predicate, subject: input.personId, object: input.matterId, grantedBy: ctx.principal.id });
        deps.auditor.emit({ channel: "caseload", action: "collaborator_added", principalId: ctx.principal.id, targetId: input.matterId, payload: { personId: input.personId, predicate } });
      }
      return roster(input.matterId);
    }),

    removeCollaborator: protectedProcedure.input(RemoveCollaboratorInput).mutation(({ ctx, input }): readonly CollaboratorView[] => {
      enforce(collaboratorGrantPolicy, { matterId: input.matterId }, ctx.principal);
      deps.directory.endEdge(input.predicate, input.personId, input.matterId);
      deps.auditor.emit({ channel: "caseload", action: "collaborator_removed", principalId: ctx.principal.id, targetId: input.matterId, payload: { personId: input.personId, predicate: input.predicate } });
      return roster(input.matterId);
    }),
  });
}

export type CaseloadRouter = ReturnType<typeof createCaseloadRouter>;
