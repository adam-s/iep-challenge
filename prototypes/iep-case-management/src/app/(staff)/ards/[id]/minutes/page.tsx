import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, asc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  ardDecisions,
  graphEdges,
  persons,
  roleAssignments,
  sectionEnrollments,
  sections,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTenantStoredEdges } from "@/db/queries/edges";
import { deriveVisibility } from "@/lib/rights/derive";
import { getNow } from "@/lib/clock/now";
import { getArdById, prettyArdSubtype } from "@/db/queries/ards";
import { MarkHeldButton } from "./MarkHeldButton";
import { RecordDecisionForm } from "./RecordDecisionForm";
import { SignatureCeremony } from "./SignatureCeremony";
import {
  classifyRoleAssignment,
  requiredRolesForArd,
  type RoleKind,
} from "@/lib/ard/required-roles";
import {
  recordingGate as recordingGateImpl,
  type ARDContext,
  type ARDParticipant,
  type ARDSubtype,
} from "@/lib/machines/ard-lifecycle";

export default async function ArdMinutesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");

  const ard = await getArdById(tenantId, id);
  if (!ard) notFound();

  if (persona.kind !== "administrator") {
    const edges = await getTenantStoredEdges(tenantId);
    const scope = deriveVisibility(persona, edges);
    if (!scope.studentIds.has(ard.studentId)) notFound();
  }

  const db = getDb();
  const now = await getNow();
  const decisions = await db
    .select()
    .from(ardDecisions)
    .where(
      and(eq(ardDecisions.tenantId, tenantId), eq(ardDecisions.meetingId, id)),
    )
    .orderBy(asc(ardDecisions.decidedAt));

  const studentDisplay = ard.studentPreferredName ?? ard.studentName;

  // ── Signature ceremony context (OBL-037) ───────────────────────────────
  const [studentRow] = await db
    .select({ dob: students.dob })
    .from(students)
    .where(eq(students.id, ard.studentId))
    .limit(1);
  const meetingDate = ard.scheduledAt ?? ard.heldAt ?? now;
  const studentAgeAtMeeting = studentRow?.dob
    ? yearsBetween(new Date(studentRow.dob), meetingDate)
    : 0;
  const genEdSections = await db
    .select({ id: sections.id })
    .from(sectionEnrollments)
    .innerJoin(sections, eq(sections.id, sectionEnrollments.sectionId))
    .where(
      and(
        eq(sectionEnrollments.tenantId, tenantId),
        eq(sectionEnrollments.studentId, ard.studentId),
        or(
          isNull(sectionEnrollments.endAt),
          gt(sectionEnrollments.endAt, now),
        ),
      ),
    );
  const requiredRoles = requiredRolesForArd({
    studentAgeAtMeeting,
    meetingSubtype: ard.subtype,
    hasGenEdEnrollment: genEdSections.length > 0,
    discussingNewEvaluationData: false,
  });

  const participantPersonIds = ard.participants.map((p) => p.personId);
  const participantRows = participantPersonIds.length
    ? await db
        .select({
          personId: persons.id,
          displayName: persons.displayName,
          roleType: roleAssignments.roleType,
        })
        .from(persons)
        .leftJoin(roleAssignments, eq(roleAssignments.personId, persons.id))
        .where(inArray(persons.id, participantPersonIds))
    : [];
  const rolesById = new Map<string, string | null>(
    participantRows.map((r) => [r.personId, r.roleType ?? null]),
  );
  const nameById = new Map(
    participantRows.map((r) => [r.personId, r.displayName]),
  );
  const parentEdges = await db
    .select({ personId: graphEdges.subjectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        eq(graphEdges.objectId, ard.studentId),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, now)),
      ),
    );
  const parentPersonIds = new Set(parentEdges.map((e) => e.personId));

  const ceremonyParticipants = ard.participants.map((p) => ({
    personId: p.personId,
    displayName: nameById.get(p.personId) ?? p.personId.slice(0, 8),
    resolvedRoleKind: parentPersonIds.has(p.personId)
      ? ("parent" as RoleKind)
      : classifyRoleAssignment(rolesById.get(p.personId) ?? null),
    signatureAt: p.signatureAt ?? null,
    agreement: p.agreement ?? null,
    excusedAt: p.excusedAt ?? null,
    excusedInputProvided: p.excusedInputProvided ?? null,
  }));

  // Translate to the ARDContext shape the lifecycle machine wants. The DB
  // participant shape is flatter than ARDParticipant — fold them.
  const ctxParticipants: ARDParticipant[] = ard.participants.map((p) => {
    const resolvedRole = parentPersonIds.has(p.personId)
      ? ("parent" as const)
      : classifyRoleAssignment(rolesById.get(p.personId) ?? null);
    return {
      personId: p.personId,
      requiredRole: (resolvedRole ?? "other") as ARDParticipant["requiredRole"],
      signatureAt: p.signatureAt,
      agreement:
        p.agreement === "agreed"
          ? "agree"
          : p.agreement === "disagreed"
            ? "disagree"
            : p.agreement === "abstained"
              ? "agree_with_exceptions"
              : undefined,
      excused: p.excusedAt
        ? { excusedAt: p.excusedAt, agreementOnFile: !!p.excusedInputProvided }
        : undefined,
    };
  });
  const ctx: ARDContext = {
    meetingId: id,
    subtype: ard.subtype as ARDSubtype,
    scheduledAt: ard.scheduledAt?.toISOString(),
    participants: ctxParticipants,
    specialFactorsConsidered: Object.fromEntries(
      Object.entries(ard.specialFactorsConsidered ?? {}).map(([k, v]) => [
        k,
        !!v?.considered,
      ]),
    ),
  };
  const gateRequiredRoles = requiredRoles.map(
    (r) => r.kind as ARDParticipant["requiredRole"],
  );
  const gate = recordingGateImpl(ctx, gateRequiredRoles);

  return (
    <div className="mx-auto w-full max-w-[80rem] space-y-6 px-6 py-6">
      <header className="space-y-2">
        <Link
          href={`/ards/${id}`}
          className="text-label text-status-info-fg hover:underline"
        >
          ← Back to ARD
        </Link>
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Minutes · {prettyArdSubtype(ard.subtype)} · {studentDisplay}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {ard.heldAt
            ? `Held ${ard.heldAt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}.`
            : "Meeting not yet recorded as held."}
        </h1>
      </header>

      {!ard.heldAt ? (
        <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
          <h2 className="text-title font-heading text-fg-default">
            Mark held
          </h2>
          <p className="mt-1 text-label text-fg-muted">
            Stamp the meeting as held to start capturing decisions.
          </p>
          <div className="mt-3">
            <MarkHeldButton meetingId={id} />
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-title font-heading text-fg-default">
          Decisions recorded
        </h2>
        {decisions.length === 0 ? (
          <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
            No decisions recorded yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {decisions.map((d) => {
              const hasPwnPath =
                d.pwnTriggerEvent != null && d.pwnTriggerScope != null;
              const pwnHref = hasPwnPath
                ? `/pwn/new?student=${ard.studentId}&trigger=${d.pwnTriggerEvent}&scope=${d.pwnTriggerScope}`
                : null;
              return (
                <li
                  key={d.id}
                  className="rounded-lg border border-border-hairline bg-bg-surface p-4"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="text-label font-medium text-fg-default">
                      {d.kind}
                    </span>
                    <span className="ml-auto text-micro text-fg-subtle">
                      {d.decidedAt.toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-2 text-body text-fg-default">
                    {d.narrative}
                  </p>
                  {pwnHref ? (
                    <div className="mt-3">
                      <Link
                        href={pwnHref}
                        className="text-label font-medium text-status-info-fg hover:underline"
                      >
                        Draft PWN from this decision →
                      </Link>
                    </div>
                  ) : (
                    <p className="mt-2 text-label text-fg-subtle">
                      No PWN required for this decision.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {ard.heldAt ? (
        <SignatureCeremony
          meetingId={id}
          participants={ceremonyParticipants}
          actingPersonId={persona.personId}
          recordingGate={gate}
        />
      ) : null}

      {ard.heldAt ? (
        <section className="rounded-lg border border-border-hairline bg-bg-surface px-4 py-4">
          <h2 className="text-title font-heading text-fg-default">
            Record a decision
          </h2>
          <p className="mt-1 text-label text-fg-muted">
            Structured DAP-style entry. If the decision proposes or refuses a
            change, pick the PWN trigger + scope so the drafter pre-fills.
          </p>
          {!gate.ok ? (
            <p className="mt-2 text-label text-status-warning-fg">
              Signature ceremony incomplete — decisions can still be drafted,
              but the meeting can't transition to “recorded” until every
              required role has signed or been excused with written input.
            </p>
          ) : null}
          <div className="mt-3">
            <RecordDecisionForm meetingId={id} />
          </div>
        </section>
      ) : null}
    </div>
  );
}

function yearsBetween(start: Date, end: Date): number {
  let years = end.getFullYear() - start.getFullYear();
  const m = end.getMonth() - start.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < start.getDate())) years -= 1;
  return Math.max(0, years);
}
