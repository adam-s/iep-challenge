import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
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
import {
  ChecksPanel,
  PrCreationShell,
} from "@/components/primitives";
import {
  getArdById,
  prettyArdSubtype,
} from "@/db/queries/ards";
import {
  runArdPrepChecks,
  passingCount,
  type ArdPrepInput,
} from "@/lib/ard/prep-checks";
import {
  classifyRoleAssignment,
  requiredRolesForArd,
  type ParticipantLike,
} from "@/lib/ard/required-roles";
import { SendNoticeButton } from "./SendNoticeButton";
import { ParticipantsList } from "./ParticipantsList";

export default async function ArdPrepPage({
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
    const tenantEdges = await getTenantStoredEdges(tenantId);
    const scope = deriveVisibility(persona, tenantEdges);
    if (!scope.studentIds.has(ard.studentId)) notFound();
  }

  const now = await getNow();
  const db = getDb();

  const [student] = await db
    .select({
      id: students.id,
      primaryLanguage: students.primaryLanguage,
      dob: students.dob,
    })
    .from(students)
    .where(eq(students.id, ard.studentId))
    .limit(1);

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
  const parentPersonIds = parentEdges.map((e) => e.personId);

  // Resolve roles of current participants so the prep panel can tell which
  // required-role buckets are already covered.
  const participantPersonIds = ard.participants.map((p) => p.personId);
  const participantRoles = participantPersonIds.length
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
    participantRoles.map((r) => [r.personId, r.roleType ?? null]),
  );
  const nameById = new Map(
    participantRoles.map((r) => [r.personId, r.displayName]),
  );

  // §300.321 required-role calculation needs student age + gen-ed enrollment.
  const meetingDate = ard.scheduledAt ?? now;
  const studentAgeAtMeeting = student?.dob
    ? yearsBetween(new Date(student.dob), meetingDate)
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
  const hasGenEdEnrollment = genEdSections.length > 0;

  const requiredRoles = requiredRolesForArd({
    studentAgeAtMeeting,
    meetingSubtype: ard.subtype,
    hasGenEdEnrollment,
    discussingNewEvaluationData: false,
  });

  // Enrich participants with their resolved §300.321 role kind so the
  // prep-checks calculator can score each required slot.
  const enrichedParticipants: ParticipantLike[] = ard.participants.map((p) => {
    const isParent = parentPersonIds.includes(p.personId);
    const roleKind = isParent
      ? ("parent" as const)
      : classifyRoleAssignment(rolesById.get(p.personId) ?? null);
    return {
      personId: p.personId,
      displayName: nameById.get(p.personId) ?? null,
      resolvedRoleKind: roleKind,
      signatureAt: p.signatureAt ?? null,
      excusedAt: p.excusedAt ?? null,
      excusedInputProvided: p.excusedInputProvided ?? null,
      confirmedAt: p.confirmedAt ?? null,
    };
  });

  const prepInput: ArdPrepInput = {
    subtype: ard.subtype,
    scheduledAt: ard.scheduledAt,
    noticeSentAt: ard.noticeSentAt,
    participants: enrichedParticipants,
    specialFactorsConsidered: ard.specialFactorsConsidered,
    parentLanguage: student?.primaryLanguage ?? "en",
    parentPersonIds,
    requiredRoles,
  };
  const checks = runArdPrepChecks(prepInput, now);

  // Missing-role hints for the ParticipantsList: when gen-ed teacher is
  // required but absent, surface candidates from the student's section
  // enrollments so the CM can pick one with one click (handoff-doc
  // acceptance criterion).
  const missingRoleHints: Array<{
    kind: (typeof requiredRoles)[number]["kind"];
    candidates: Array<{ personId: string; displayName: string; context?: string }>;
  }> = [];
  const missingRoles = checks
    .filter((c) => !c.passing)
    .map((c) => c.key)
    .filter((key): key is (typeof requiredRoles)[number]["kind"] =>
      requiredRoles.some((r) => r.kind === key),
    );
  if (missingRoles.includes("gen_ed_teacher") && genEdSections.length > 0) {
    const teacherRows = await db
      .select({
        personId: persons.id,
        displayName: persons.displayName,
        courseCode: sections.courseCode,
        title: sections.title,
      })
      .from(sections)
      .innerJoin(persons, eq(persons.id, sections.teacherOfRecordId))
      .where(
        inArray(
          sections.id,
          genEdSections.map((s) => s.id),
        ),
      );
    const dedup = new Map<string, { personId: string; displayName: string; context?: string }>();
    for (const t of teacherRows) {
      if (dedup.has(t.personId)) continue;
      dedup.set(t.personId, {
        personId: t.personId,
        displayName: t.displayName,
        context: `${t.courseCode} · ${t.title}`,
      });
    }
    missingRoleHints.push({
      kind: "gen_ed_teacher",
      candidates: Array.from(dedup.values()),
    });
  }
  const passing = passingCount(checks);
  const studentName = ard.studentPreferredName ?? ard.studentName;
  const allPass = passing === checks.length;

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
          ARD prep · {prettyArdSubtype(ard.subtype)} · {studentName}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {allPass
            ? "Ready to send notice."
            : `${checks.length - passing} thing${checks.length - passing === 1 ? "" : "s"} left before the family notice goes out.`}
        </h1>
      </header>

      <PrCreationShell
        title={prettyArdSubtype(ard.subtype)}
        subtitle={
          ard.scheduledAt
            ? `Scheduled ${ard.scheduledAt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}`
            : "Not yet scheduled"
        }
        sidebar={
          <div className="space-y-4">
            <ChecksPanel
              total={checks.length}
              passing={passing}
              items={checks.map((c) => ({
                label: c.detail ? `${c.label} — ${c.detail}` : c.label,
                ok: c.passing,
              }))}
            />
          </div>
        }
        statusBox={
          <div className="flex items-center gap-3">
            <span className="text-label text-fg-muted">
              {ard.noticeSentAt
                ? `Notice sent ${ard.noticeSentAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                : allPass
                  ? "All checks passing — ready to send"
                  : `${passing}/${checks.length} checks passing`}
            </span>
            <div className="flex-1" />
            <SendNoticeButton
              meetingId={id}
              alreadySent={!!ard.noticeSentAt}
              disabled={!allPass}
            />
          </div>
        }
      >
        <ParticipantsList
          meetingId={id}
          participants={enrichedParticipants.map((p) => ({
            personId: p.personId,
            displayName: p.displayName ?? p.personId.slice(0, 8),
            resolvedRoleKind: p.resolvedRoleKind,
            excusedAt: p.excusedAt ?? null,
            excusedInputProvided: p.excusedInputProvided ?? null,
            confirmedAt: p.confirmedAt ?? null,
          }))}
          missingRoleHints={missingRoleHints}
        />

        <section aria-label="Special factors" className="space-y-2">
          <h2 className="text-title font-heading text-fg-default">
            Special factors
          </h2>
          <p className="text-label text-fg-muted">
            34 CFR §300.324(a)(2) — review behavior, LEP/language, Braille,
            deaf/hard-of-hearing communication, and assistive technology.
          </p>
          {Object.keys(ard.specialFactorsConsidered ?? {}).length === 0 ? (
            <p className="rounded-md border border-dashed border-border-hairline bg-bg-surface-muted px-3 py-2 text-label text-fg-muted">
              No special factors flagged yet. The team should review the
              5-item checklist at the meeting.
            </p>
          ) : (
            <ul className="space-y-1">
              {Object.entries(ard.specialFactorsConsidered ?? {}).map(
                ([key, v]) => (
                  <li
                    key={key}
                    className="rounded-md border border-border-hairline bg-bg-surface px-3 py-2 text-label"
                  >
                    <span className="font-medium text-fg-default">
                      {prettyFactor(key)}
                    </span>
                    <span className="ml-2 text-fg-muted">
                      {v?.considered ? "Considered" : "Not considered"}
                    </span>
                    {v?.rationale ? (
                      <span className="ml-2 text-fg-muted">
                        · {v.rationale}
                      </span>
                    ) : null}
                  </li>
                ),
              )}
            </ul>
          )}
        </section>
      </PrCreationShell>
    </div>
  );
}

const ROLE_LABEL: Record<string, string> = {
  administrator: "Administrator",
  case_manager: "Case manager",
  special_ed_teacher: "Special-ed teacher",
  gen_ed_teacher: "Gen-ed teacher",
  related_service_provider: "Related-service provider",
  evaluator: "Evaluator",
  parent: "Parent",
};

function prettyRole(role: string | null | undefined): string {
  if (!role) return "Participant";
  return ROLE_LABEL[role] ?? role.replace(/_/g, " ");
}

const FACTOR_LABEL: Record<string, string> = {
  behavior: "Behavior impedes learning",
  lep_language: "Limited English proficiency",
  braille: "Braille needs",
  deaf_hh_communication: "Deaf / hard-of-hearing",
  assistive_technology: "Assistive technology",
};

function prettyFactor(k: string): string {
  return FACTOR_LABEL[k] ?? k.replace(/_/g, " ");
}

function yearsBetween(start: Date, end: Date): number {
  let years = end.getFullYear() - start.getFullYear();
  const m = end.getMonth() - start.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < start.getDate())) years -= 1;
  return Math.max(0, years);
}
