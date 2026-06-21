import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { getNow } from "@/lib/clock/now";
import {
  listDisclosuresForStudent,
  listSchoolOfficialAccessForStudent,
  listStudentsMini,
  studentIdsForLegalParty,
} from "@/db/queries/disclosure-log";
import { DisclosureCard } from "@/components/primitives";
import { prettyDisclosureAction } from "@/lib/disclosure/recordable-actions";

const ROLE_LABEL: Record<string, string> = {
  case_manager: "Case manager",
  gen_ed_teacher: "Teacher",
  related_service_provider: "Service provider (speech, OT, counseling, etc.)",
  administrator: "Administrator",
  other: "Other school official",
};

const SIXTY_DAYS_MS = 60 * 86_400_000;

export default async function FamilyDisclosuresPage() {
  const persona = await getActingPersona();
  if (persona.kind !== "family") redirect("/");

  const tenantId = await getActiveTenantId();
  const now = await getNow();
  const since = new Date(now.getTime() - SIXTY_DAYS_MS);

  const childIds = await studentIdsForLegalParty(tenantId, persona.personId, now);
  if (childIds.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[48rem] space-y-3 px-6 py-10">
        <h1 className="text-hero font-heading text-fg-default">
          Who has accessed your child&apos;s record
        </h1>
        <p className="text-body text-fg-muted">
          We don&apos;t have any children linked to your account yet. Please
          contact your child&apos;s school to set this up.
        </p>
      </div>
    );
  }
  const children = await listStudentsMini(tenantId, childIds);

  const perChild = await Promise.all(
    children.map(async (c) => {
      const [disclosures, officials] = await Promise.all([
        listDisclosuresForStudent(tenantId, c.id, since),
        listSchoolOfficialAccessForStudent(tenantId, c.id, since),
      ]);
      return { child: c, disclosures, officials };
    }),
  );

  return (
    <div className="mx-auto w-full max-w-[56rem] space-y-8 px-6 py-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          FERPA §99.32 disclosure log · past 60 days
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          Who has accessed your child&apos;s record
        </h1>
        <p className="text-body text-fg-muted">
          The law gives you the right to inspect the log of who has accessed
          your child&apos;s school records. Two views below for each child:
          disclosures to people outside the school team, and the school staff
          who have legitimate access today.
        </p>
      </header>

      {perChild.map(({ child, disclosures, officials }) => {
        const childName = child.preferredName ?? child.legalName;
        return (
          <section
            key={child.id}
            aria-labelledby={`child-${child.id}`}
            className="space-y-4"
          >
            <h2
              id={`child-${child.id}`}
              className="text-title font-heading text-fg-default"
            >
              {childName}
              {child.gradeLevel ? (
                <span className="ml-2 text-label text-fg-muted">
                  grade {child.gradeLevel}
                </span>
              ) : null}
            </h2>

            <DisclosureCard
              audience="family"
              headline={
                disclosures.length === 0
                  ? "No outside disclosures in the past 60 days"
                  : `${disclosures.length} disclosure${disclosures.length === 1 ? "" : "s"} to outside parties`
              }
              summary={
                disclosures.length === 0 ? (
                  <p>
                    No one outside the school team has accessed{" "}
                    {childName}&apos;s record in the past 60 days. The school
                    team still has legitimate access — see the next section.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {disclosures.map((d) => (
                      <li
                        key={d.id}
                        className="rounded-md border border-border-hairline bg-bg-surface-sunk p-3"
                      >
                        <p className="text-body text-fg-default">
                          <span className="font-medium">
                            {prettyDisclosureAction(d.action)}
                          </span>
                          {" · "}
                          <span className="font-numeric text-fg-muted">
                            {d.occurredAt.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </p>
                        {d.recipientName ? (
                          <p className="text-label text-fg-muted">
                            Sent to {d.recipientName}
                          </p>
                        ) : null}
                        {d.actorName ? (
                          <p className="text-label text-fg-subtle">
                            Recorded by {d.actorName}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )
              }
              citation={{
                ref: "34 CFR §99.32",
                text: "Each educational agency or institution must maintain a record of each request for access to and each disclosure of personally identifiable information from the education records of each student … The record must include — (1) The parties who have requested or received personally identifiable information from the education records; and (2) The legitimate interests the parties had in requesting or obtaining the information.",
              }}
            />

            <DisclosureCard
              audience="family"
              headline={`School staff with access (${officials.length})`}
              summary={
                officials.length === 0 ? (
                  <p>No staff currently tied to {childName}&apos;s record.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {officials.map((o) => (
                      <li
                        key={o.personId}
                        className="flex flex-wrap items-baseline gap-3 text-body text-fg-default"
                      >
                        <span className="font-medium">{o.personName}</span>
                        <span className="text-label text-fg-muted">
                          {ROLE_LABEL[o.role] ?? o.role}
                        </span>
                        {o.lastAccessAt ? (
                          <span className="font-numeric text-label text-fg-subtle">
                            last touched{" "}
                            {o.lastAccessAt.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )
              }
              context={
                <p className="text-body text-fg-default">
                  These are the people on {childName}&apos;s team who can see
                  their school record under FERPA&apos;s &ldquo;legitimate
                  educational interest&rdquo; rule (34 CFR §99.31(a)(1)).
                  Teachers see their own students. Service providers see the
                  students they support. Administrators have school-wide
                  access for oversight.
                </p>
              }
            />
          </section>
        );
      })}

      <footer className="space-y-1 border-t border-border-hairline pt-4 text-label text-fg-muted print:hidden">
        <p>
          Want a copy of {children.length > 1 ? "your child's" : "your child&apos;s"}{" "}
          records?{" "}
          <Link href="/family/records" className="font-medium text-fg-default underline">
            Request a records copy →
          </Link>
        </p>
        <p>
          You can also print this page for your records (Cmd/Ctrl + P).
        </p>
      </footer>
    </div>
  );
}

export const dynamic = "force-dynamic";
