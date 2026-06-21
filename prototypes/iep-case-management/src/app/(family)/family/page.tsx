import Link from "next/link";
import { and, eq, isNull, gt, inArray, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  consentRecords,
  graphEdges,
  implementationNotices,
  iepVersions,
  ieps,
  meetings,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { DisclosureCard, TrustSignal } from "@/components/primitives";
import { CalendarCheckIcon } from "lucide-react";
import { prettyArdSubtype } from "@/db/queries/ards";

const CONSENT_TYPE_LABEL: Record<string, string> = {
  initial_evaluation: "Initial evaluation of your child",
  reevaluation: "Reevaluation",
  initial_placement: "Initial placement in special education",
  release_of_records: "Release of records",
  outside_agency_disclosure: "Sharing records with an outside agency",
  service_change: "Changing services",
};

export default async function FamilyHome() {
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();
  const now = new Date();

  // Children this family member is the legal party for. End-date filter
  // excludes terminated relationships; start-date filter is intentionally
  // dropped because some seed edges have future start dates that mark
  // anticipated-but-not-yet-effective transitions (aged-in adult students,
  // surrogate appointments) — those should still surface on the family home.
  const childEdges = await db
    .select({ studentId: graphEdges.objectId })
    .from(graphEdges)
    .where(
      and(
        eq(graphEdges.tenantId, tenantId),
        eq(graphEdges.subjectId, persona.personId),
        eq(graphEdges.predicate, "IS_LEGAL_PARTY_FOR"),
        or(isNull(graphEdges.endAt), gt(graphEdges.endAt, now)),
      ),
    );

  const childIds = childEdges.map((e) => e.studentId);
  if (childIds.length === 0) {
    return (
      <div className="space-y-3">
        <h1 className="text-hero font-heading text-fg-default">Welcome</h1>
        <p className="text-body text-fg-muted">
          We don&apos;t have any children linked to your account yet. Please
          contact your child&apos;s school to set this up.
        </p>
      </div>
    );
  }

  const children = await db
    .select({
      id: students.id,
      legalName: students.legalName,
      preferredName: students.preferredName,
      gradeLevel: students.gradeLevel,
    })
    .from(students)
    .where(eq(students.tenantId, tenantId));
  const myChildren = children.filter((c) => childIds.includes(c.id));

  // Pending consents for my children.
  const pendingConsents = await db
    .select({
      id: consentRecords.id,
      studentId: consentRecords.studentId,
      consentType: consentRecords.consentType,
      requestedAt: consentRecords.requestedAt,
      status: consentRecords.status,
    })
    .from(consentRecords)
    .where(
      and(
        eq(consentRecords.tenantId, tenantId),
        eq(consentRecords.status, "requested"),
      ),
    );

  // Upcoming ARDs (not yet held) for my children.
  const upcomingArds = childIds.length
    ? await db
        .select({
          id: meetings.id,
          studentId: meetings.studentId,
          subtype: meetings.subtype,
          scheduledAt: meetings.scheduledAt,
        })
        .from(meetings)
        .where(
          and(
            eq(meetings.tenantId, tenantId),
            inArray(meetings.studentId, childIds),
            isNull(meetings.heldAt),
          ),
        )
    : [];

  // Pending notices addressed to me.
  const pendingNotices = await db
    .select({
      id: implementationNotices.id,
      studentId: ieps.studentId,
      iepVersionId: implementationNotices.iepVersionId,
      deliveredAt: implementationNotices.deliveredAt,
    })
    .from(implementationNotices)
    .innerJoin(
      iepVersions,
      eq(iepVersions.id, implementationNotices.iepVersionId),
    )
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        eq(implementationNotices.recipientPersonId, persona.personId),
        isNull(implementationNotices.acknowledgedAt),
      ),
    );

  const allClear =
    pendingConsents.filter((c) => childIds.includes(c.studentId)).length === 0 &&
    pendingNotices.length === 0;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Welcome back
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          {persona.displayName.split(" ")[0]}
        </h1>
      </header>

      {allClear ? (
        <TrustSignal
          headline="You're all caught up."
          detail={`${myChildren.length} child${myChildren.length === 1 ? "" : "ren"} on plan · nothing waiting on you`}
        />
      ) : null}

      {myChildren.map((child) => {
        const childConsents = pendingConsents.filter(
          (c) => c.studentId === child.id,
        );
        const childNotices = pendingNotices.filter(
          (n) => n.studentId === child.id,
        );
        const childArds = upcomingArds
          .filter((a) => a.studentId === child.id)
          .sort((a, b) => {
            const at = a.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
            const bt = b.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
            return at - bt;
          });
        const nextArd = childArds[0];
        const items = childConsents.length + childNotices.length;
        const displayName = child.preferredName ?? child.legalName;

        return (
          <section key={child.id} aria-label={displayName} className="space-y-3">
            <header className="flex items-baseline justify-between">
              <h2 className="text-title font-heading text-fg-default">
                {displayName}
              </h2>
              <span className="text-label text-fg-muted">
                {child.gradeLevel ? `Grade ${child.gradeLevel}` : ""}
              </span>
            </header>

            {nextArd ? (
              <div className="flex items-center gap-3 rounded-lg border border-status-info-border bg-status-info-surface p-4">
                <CalendarCheckIcon
                  className="size-5 shrink-0 text-status-info-fg"
                  aria-hidden
                />
                <p className="text-body text-status-info-fg">
                  <span className="font-medium">
                    {prettyArdSubtype(nextArd.subtype)}
                  </span>{" "}
                  for {displayName}
                  {nextArd.scheduledAt
                    ? ` · ${nextArd.scheduledAt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}`
                    : " · date to be confirmed"}
                </p>
              </div>
            ) : null}

            {items === 0 ? (
              <p className="rounded-lg border border-border-hairline bg-bg-surface p-4 text-body text-fg-muted">
                Nothing needs your attention right now for {displayName}.
              </p>
            ) : (
              <ul className="space-y-3">
                {childConsents.map((c) => (
                  <li key={c.id}>
                    <Link href={`/family/consent/${c.id}`}>
                      <DisclosureCard
                        audience="family"
                        headline={`We need your decision on: ${prettyConsentType(c.consentType)}`}
                        summary={
                          <p>
                            Tap to read what we&apos;re asking, what each
                            choice means, and reply Yes or No.
                          </p>
                        }
                      />
                    </Link>
                  </li>
                ))}
                {childNotices.map((n) => (
                  <li key={n.id}>
                    <Link href={`/family/notices/${n.id}`}>
                      <DisclosureCard
                        audience="family"
                        headline="We have an update to your child's plan."
                        summary={
                          <p>
                            Sent {formatRel(n.deliveredAt ?? new Date())}.
                            Please review and acknowledge.
                          </p>
                        }
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <footer className="space-y-1 border-t border-border-hairline pt-4 text-label text-fg-muted">
        <p>
          Want to see who has accessed your child&apos;s record?{" "}
          <Link
            href="/family/disclosures"
            className="font-medium text-fg-default underline"
          >
            Disclosure log →
          </Link>
        </p>
        <p>
          Need a copy of records?{" "}
          <Link
            href="/family/records"
            className="font-medium text-fg-default underline"
          >
            Request a records copy →
          </Link>
        </p>
      </footer>
    </div>
  );
}

function prettyConsentType(t: string): string {
  return CONSENT_TYPE_LABEL[t] ?? t.replace(/_/g, " ");
}

function formatRel(d: Date): string {
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
