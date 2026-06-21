import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  iepVersions,
  ieps,
  implementationNotices,
  priorWrittenNotices,
  students,
} from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { DisclosureCard } from "@/components/primitives";
import { AcknowledgeForm } from "./AcknowledgeForm";

export default async function FamilyNoticePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();

  const [notice] = await db
    .select({
      id: implementationNotices.id,
      iepVersionId: implementationNotices.iepVersionId,
      responsibilityRef: implementationNotices.responsibilityRef,
      deliveredAt: implementationNotices.deliveredAt,
      acknowledgedAt: implementationNotices.acknowledgedAt,
      studentId: ieps.studentId,
      studentName: students.legalName,
      preferredName: students.preferredName,
      effectiveAt: iepVersions.effectiveAt,
    })
    .from(implementationNotices)
    .innerJoin(
      iepVersions,
      eq(iepVersions.id, implementationNotices.iepVersionId),
    )
    .innerJoin(ieps, eq(ieps.id, iepVersions.iepId))
    .innerJoin(students, eq(students.id, ieps.studentId))
    .where(
      and(
        eq(implementationNotices.tenantId, tenantId),
        eq(implementationNotices.id, id),
        eq(implementationNotices.recipientPersonId, persona.personId),
      ),
    )
    .limit(1);
  if (!notice) notFound();

  // Find a related PWN (most recent for this student) so we can render the
  // legal "Action described" + "Rationale" as the deeper context layer.
  const [linkedPwn] = await db
    .select({
      actionDescription: priorWrittenNotices.actionDescription,
      rationale: priorWrittenNotices.rationale,
      triggerEvent: priorWrittenNotices.triggerEvent,
      triggerScope: priorWrittenNotices.triggerScope,
    })
    .from(priorWrittenNotices)
    .where(
      and(
        eq(priorWrittenNotices.tenantId, tenantId),
        eq(priorWrittenNotices.studentId, notice.studentId),
      ),
    )
    .limit(1);

  const childName = notice.preferredName ?? notice.studentName;
  const alreadyAcknowledged = notice.acknowledgedAt != null;

  if (notice.responsibilityRef === "transfer_of_rights_notice") {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <p className="text-label uppercase tracking-wide text-fg-subtle">
            Notice for {childName}
          </p>
          <h1 className="text-hero font-heading text-fg-default">
            Transfer of rights at age 18
          </h1>
        </header>

        <DisclosureCard
          audience="family"
          headline="What's changing when your child turns 18"
          summary={
            <p>
              When {childName} turns 18, most decisions about their special
              education shift from you to them. They become the legal
              decision-maker for their IEP — they can attend their own ARD
              meetings, sign their own consents, and decide who is invited.
            </p>
          }
          context={
            <p className="text-body text-fg-default">
              This is required by federal law (IDEA) and Texas law. Schools
              must inform you and {childName} of this change at least one
              year before they turn 18 — that&apos;s why you&apos;re seeing
              this notice now.
            </p>
          }
          citation={{
            ref: "34 CFR §300.520 / 19 TAC §89.1049",
            text: "A State that transfers rights at the age of majority must provide any notice required by this part to both the parent and the child. All other rights accorded to parents under Part B of the Act transfer to the child.",
          }}
          defaultOpen={true}
        />

        <DisclosureCard
          audience="family"
          headline="What stays the same"
          summary={
            <p>
              You can still receive copies of {childName}&apos;s IEP, be
              invited to ARD meetings, and continue supporting their education.
              They can choose to keep you involved. Your role as a guide,
              caregiver, and advocate doesn&apos;t end at 18 — only the
              legal decision-making changes.
            </p>
          }
        />

        <DisclosureCard
          audience="family"
          headline="If your child needs help making decisions"
          summary={
            <p>
              Some students need adult support to make legal decisions.
              Options include supported decision-making agreements, power of
              attorney, or guardianship — each with very different effects on
              {" "}{childName}&apos;s rights. The Texas Education Agency offers
              model forms, and Disability Rights Texas can answer questions
              for free.
            </p>
          }
          context={
            <p className="text-body text-fg-default">
              Talk with the ARD team and, if you can, an attorney before
              {childName} turns 18. The least-restrictive option that still
              meets their needs is the right starting point.
            </p>
          }
        />

        <AcknowledgeForm
          noticeId={notice.id}
          alreadyAcknowledged={alreadyAcknowledged}
          acknowledgedAt={notice.acknowledgedAt?.toISOString()}
        />

        <p className="text-label text-fg-subtle">
          Questions? Contact your campus parent-support coordinator or visit
          drtx.org.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Notice for {childName}
        </p>
        <h1 className="text-hero font-heading text-fg-default">
          An update to your child&apos;s plan
        </h1>
      </header>

      <DisclosureCard
        audience="family"
        headline="What this means in plain language"
        summary={
          <p>
            The school updated {childName}&apos;s individualized education
            plan, effective {formatAbsolute(notice.effectiveAt)}. The next
            section shows what changed and why.
          </p>
        }
        context={
          linkedPwn ? (
            <>
              <p className="text-body text-fg-default">
                <strong className="font-medium">What changed:</strong>{" "}
                {linkedPwn.actionDescription ?? "—"}
              </p>
              <p className="text-body text-fg-default">
                <strong className="font-medium">Why:</strong>{" "}
                {linkedPwn.rationale ?? "—"}
              </p>
            </>
          ) : (
            <p className="text-body text-fg-muted">
              Detailed action description not on file. Contact your campus
              parent-support coordinator if you have questions.
            </p>
          )
        }
        defaultOpen={true}
      />

      <DisclosureCard
        audience="family"
        headline="Your rights"
        summary={
          <p>
            You always have the right to disagree with this notice, to ask
            for an evaluation, to bring an advocate, or to request a
            meeting. Tap to read the verbatim regulation.
          </p>
        }
        citation={{
          ref: "34 CFR §300.503(b)",
          text:
            "The notice required under paragraph (a) of this section must include — (1) A description of the action proposed or refused by the agency; (2) An explanation of why the agency proposes or refuses to take the action; (3) A description of each evaluation procedure, assessment, record, or report the agency used as a basis for the proposed or refused action; (4) A statement that the parents of a child with a disability have protection under the procedural safeguards of this part and, if this notice is not an initial referral for evaluation, the means by which a copy of a description of the procedural safeguards can be obtained; (5) Sources for parents to contact to obtain assistance in understanding the provisions of this part; (6) A description of other options that the IEP Team considered and the reasons why those options were rejected; and (7) A description of other factors that are relevant to the agency's proposal or refusal.",
        }}
      />

      <DisclosureCard
        audience="family"
        headline="What happens next"
        summary={
          <p>
            Once you acknowledge, the school knows you&apos;ve seen this
            and the new plan starts being put into practice. Acknowledging
            does not mean you agree — it means you&apos;ve read it.
          </p>
        }
      />

      <AcknowledgeForm
        noticeId={notice.id}
        alreadyAcknowledged={alreadyAcknowledged}
        acknowledgedAt={notice.acknowledgedAt?.toISOString()}
      />

      <p className="text-label text-fg-subtle">
        Questions? Contact your campus parent-support coordinator.
      </p>
    </div>
  );
}

function formatAbsolute(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
