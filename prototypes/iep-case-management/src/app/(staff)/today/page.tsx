import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getTodayBrief } from "@/db/queries/today";
import { getNow } from "@/lib/clock/now";
import {
  Body,
  Caption,
  CareGapCard,
  Heading,
  OutstandingOrdersPanel,
  PageHeader,
  PageShell,
  Panel,
  StatusPill,
  TrustSignal,
  type OrderItem,
} from "@/components/primitives";
import { prettyArdSubtype } from "@/db/queries/ards";
import { MarkDeliveredButton } from "./MarkDeliveredButton";
import { listNewImplementerAssignments } from "@/db/queries/new-implementer-assignments";

export default async function TodayPage() {
  const persona = await getActingPersona();
  if (persona.kind === "family") redirect("/family");
  // Sped teachers have one queue at /; folding /today into the merged
  // overview avoids the same persona seeing two competing surfaces.
  if (persona.kind === "special_ed_teacher") redirect("/");

  const tenantId = await getActiveTenantId();
  const asOf = await getNow();
  const brief = await getTodayBrief({ tenantId, persona, asOf });

  const totalStudents = countStudents(brief.lessons);
  const totalLessons = brief.lessons.length;
  const allMatches = brief.lessons.flatMap((l) =>
    l.students.flatMap((s) => s.matches),
  );
  const totalSupports = allMatches.length;

  const deliveredKeys = new Set(
    brief.lessons.flatMap((l) =>
      l.students.flatMap((s) =>
        s.recentDeliveries.map((r) => deliveryKey(s.studentId, r.supportId)),
      ),
    ),
  );
  const pendingSupports = brief.lessons.flatMap((l) =>
    l.students.flatMap((s) =>
      s.matches.filter(
        (m) => !deliveredKeys.has(deliveryKey(s.studentId, m.support.id)),
      ),
    ),
  ).length;

  const headline = headlineFor(brief.lessons.length, pendingSupports);

  // OBL-044 — newly assigned supports/services on a student's IEP that the
  // CM has declared implementation underway for. Shown to implementer-style
  // personas only (gen-ed, sped, RSP, specialist). CMs see this through their
  // own queue; admins/family don't need it.
  const showNewAssignments = [
    "gen_ed_teacher",
    "special_ed_teacher",
    "related_service_provider",
  ].includes(persona.kind);
  const newAssignments = showNewAssignments
    ? await listNewImplementerAssignments(tenantId, persona.personId)
    : [];
  const newAssignmentStudentCount = new Set(
    newAssignments.map((n) => n.studentId),
  ).size;

  return (
    <PageShell density="compact">
      <PageHeader
        eyebrow={`${asOf.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} · ${persona.displayName}`}
        title={headline}
        description={
          totalLessons > 0
            ? `${totalLessons} period${totalLessons === 1 ? "" : "s"} · ${totalStudents} student${totalStudents === 1 ? "" : "s"} on IEPs · ${totalSupports} support${totalSupports === 1 ? "" : "s"} to deliver`
            : undefined
        }
      />

      {/* Terminal-state block: everything actionable is done. Renders
          *above* the lesson list so the implementer sees the win first;
          the list stays for reference but is no longer the headline. */}
      {brief.lessons.length > 0 &&
      pendingSupports === 0 &&
      newAssignments.length === 0 &&
      brief.pendingArdInvitations.length === 0 ? (
        <TrustSignal
          headline="Everything's delivered for today."
          detail={`${totalSupports} support${totalSupports === 1 ? "" : "s"} across ${totalLessons} period${totalLessons === 1 ? "" : "s"} — all marked.`}
          asOf={asOf.toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
          })}
        />
      ) : null}

      {newAssignments.length > 0 ? (
        <CareGapCard
          headline={
            newAssignments.length === 1
              ? `1 new IEP assignment effective ${formatDate(newAssignments[0].effectiveAt!)}`
              : `${newAssignments.length} new IEP assignments across ${newAssignmentStudentCount} student${newAssignmentStudentCount === 1 ? "" : "s"}`
          }
          detail={summarizeAssignments(newAssignments)}
          status="warning"
          action={{
            label: "Review supports",
            href: `/ieps/${newAssignments[0].iepVersionId}`,
          }}
        />
      ) : null}

      {brief.pendingArdInvitations.length > 0 ? (
        <OutstandingOrdersPanel
          heading="Pending ARD invitations"
          items={brief.pendingArdInvitations.map<OrderItem>((inv) => ({
            headline: `ARD invitation — ${inv.studentName}`,
            detail: `${prettyArdSubtype(inv.subtype)}${inv.scheduledAt ? ` · ${new Date(inv.scheduledAt).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}` : ""}`,
            status: inv.scheduledAt && new Date(inv.scheduledAt) < asOf ? "overdue" : "info",
            href: `/ards/${inv.meetingId}/invitations`,
          }))}
          emptyLabel="No pending invitations."
        />
      ) : null}

      {brief.emptyReason || brief.lessons.length === 0 ? (
        <CareGapCard
          headline="Nothing scheduled today"
          detail={brief.emptyReason ?? "Your roster has no lessons in your scope today."}
          status="ok"
          action={{ label: "Browse roster", href: "/students" }}
        />
      ) : (
        <div className="space-y-6">
          {brief.lessons.map((lesson) => (
            <Panel
              key={lesson.lessonId}
              as="section"
              aria-label={lesson.title}
              className="overflow-hidden p-0"
            >
              <header className="flex items-baseline gap-3 border-b border-border-hairline px-4 py-3">
                <Caption numeric tone="default" as="span">
                  {formatTime(lesson.scheduledAt)}
                </Caption>
                <Heading level={2} as="span">
                  {lesson.title}
                </Heading>
                <Caption as="span">{lesson.sectionTitle}</Caption>
                {lesson.durationMinutes ? (
                  <Caption as="span" className="ml-auto">
                    {lesson.durationMinutes} min
                  </Caption>
                ) : null}
              </header>

              {lesson.students.length === 0 ? (
                <div className="px-4 py-3">
                  <Caption>No students on IEPs in this period.</Caption>
                </div>
              ) : (
                <ul className="divide-y divide-border-hairline">
                  {lesson.students.map((s) => {
                    const delivered = new Set(
                      s.recentDeliveries.map((r) => r.supportId),
                    );
                    return (
                      <li key={s.studentId} className="px-4 py-3">
                        <div className="flex items-baseline gap-3">
                          <Link
                            href={`/students/${s.studentId}`}
                            className="hover:underline"
                          >
                            <Body as="span">{s.studentName}</Body>
                          </Link>
                          <Caption as="span">
                            {s.matches.length === 0
                              ? "no supports apply today"
                              : `${s.matches.length} support${s.matches.length === 1 ? "" : "s"}`}
                          </Caption>
                        </div>
                        {s.matches.length > 0 ? (
                          <ul className="mt-2 space-y-1">
                            {s.matches.map((m) => {
                              const isDelivered = delivered.has(m.support.id);
                              return (
                                <li
                                  key={`${s.studentId}-${m.support.id}`}
                                  className="flex items-center gap-3"
                                >
                                  <Caption tone="default" className="flex-1">
                                    {m.support.description}
                                  </Caption>
                                  {isDelivered ? (
                                    <StatusPill tone="passing">
                                      ✓ Delivered
                                    </StatusPill>
                                  ) : (
                                    <MarkDeliveredButton
                                      supportId={m.support.id}
                                      studentId={s.studentId}
                                      lessonId={lesson.lessonId}
                                    />
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          ))}
        </div>
      )}
    </PageShell>
  );
}

function deliveryKey(studentId: string, supportId: string): string {
  return `${studentId}:${supportId}`;
}

function countStudents(lessons: Array<{ students: Array<{ studentId: string }> }>): number {
  const ids = new Set<string>();
  for (const l of lessons) {
    for (const s of l.students) ids.add(s.studentId);
  }
  return ids.size;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function summarizeAssignments(
  rows: Array<{
    studentName: string;
    roleAssignmentSlice:
      | { supports: Array<unknown>; services: Array<unknown> }
      | null;
  }>,
): string {
  const totals = rows.reduce(
    (acc, r) => {
      acc.supports += r.roleAssignmentSlice?.supports.length ?? 0;
      acc.services += r.roleAssignmentSlice?.services.length ?? 0;
      return acc;
    },
    { supports: 0, services: 0 },
  );
  const first = rows[0]?.studentName ?? "student";
  const rest = rows.length > 1 ? ` + ${rows.length - 1} more` : "";
  const parts: string[] = [];
  if (totals.supports)
    parts.push(`${totals.supports} support${totals.supports === 1 ? "" : "s"}`);
  if (totals.services)
    parts.push(`${totals.services} service line${totals.services === 1 ? "" : "s"}`);
  return `${parts.join(" · ") || "Review the new assignments"} for ${first}${rest}.`;
}

function headlineFor(lessons: number, pendingSupports: number): string {
  if (lessons === 0) return "You're caught up.";
  if (pendingSupports === 0) {
    return "Everything's delivered for today.";
  }
  return pendingSupports === 1
    ? "1 support to deliver today."
    : `${pendingSupports} supports to deliver today.`;
}
