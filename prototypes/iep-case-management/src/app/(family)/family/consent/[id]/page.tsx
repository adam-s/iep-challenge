import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { consentRecords, students } from "@/db/schema";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getActingPersona } from "@/lib/rights/persona";
import { DisclosureCard } from "@/components/primitives";
import { ConsentResponseForm } from "./ConsentResponseForm";
import { RevokeConsentButton } from "./RevokeConsentButton";

const CONSENT_LABEL: Record<string, string> = {
  initial_evaluation: "Initial evaluation",
  initial_services: "Initial placement in special education",
  reevaluation: "Reevaluation",
  amendment_without_meeting: "Change to the plan without a meeting",
  meeting_participation: "Participation in an IEP meeting",
  records_release: "Release of records",
  outside_agency_participation: "Sharing records with an outside agency",
};

const CONSENT_DECISION_AID: Record<
  string,
  { ifAgree: string[]; ifRefuse: string[] }
> = {
  initial_evaluation: {
    ifAgree: [
      "The school will conduct an evaluation to see whether your child has a disability and needs special education.",
      "Evaluations include observations, tests, and possibly interviews. They have no cost to you.",
      "You'll see the results in a written report and meet with the team to talk about next steps.",
    ],
    ifRefuse: [
      "No evaluation will happen at this time. Your child stays in their current program.",
      "If concerns continue, the school can ask again later.",
      "You can change your mind at any time.",
    ],
  },
  reevaluation: {
    ifAgree: [
      "The school will look at how your child is doing now and decide whether new tests are needed.",
      "The team will use the results to update your child's plan.",
    ],
    ifRefuse: [
      "The school will keep using the most recent evaluation results.",
      "If the team thinks new information is needed to keep your child's plan accurate, they may need to talk with you again.",
    ],
  },
  initial_services: {
    ifAgree: [
      "Your child will start receiving special education services as described in the plan.",
      "You'll be a member of the team that meets at least once a year to review progress.",
    ],
    ifRefuse: [
      "Your child won't start special education services. They stay in general education.",
      "You can change your mind later if you want services to begin.",
    ],
  },
  amendment_without_meeting: {
    ifAgree: [
      "The team will make the change to your child's plan without holding a full meeting.",
      "You'll get a written copy of the updated plan.",
    ],
    ifRefuse: [
      "The team will schedule a meeting to discuss the proposed change with you.",
    ],
  },
  records_release: {
    ifAgree: [
      "The school will share your child's records with the person or office you've named.",
      "The records will only include what's relevant to the request.",
    ],
    ifRefuse: [
      "No records will be shared.",
      "You can change your mind at any time.",
    ],
  },
};

export default async function ConsentDecisionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();
  const db = getDb();

  const [record] = await db
    .select({
      id: consentRecords.id,
      consentType: consentRecords.consentType,
      status: consentRecords.status,
      studentId: consentRecords.studentId,
      studentName: students.legalName,
      preferredName: students.preferredName,
      requestedAt: consentRecords.requestedAt,
    })
    .from(consentRecords)
    .innerJoin(students, eq(students.id, consentRecords.studentId))
    .where(
      and(
        eq(consentRecords.tenantId, tenantId),
        eq(consentRecords.id, id),
      ),
    )
    .limit(1);
  if (!record) notFound();
  void persona;

  const label = CONSENT_LABEL[record.consentType] ?? record.consentType;
  const childName = record.preferredName ?? record.studentName;
  const aid = CONSENT_DECISION_AID[record.consentType] ?? {
    ifAgree: ["The school will proceed."],
    ifRefuse: ["The school will not proceed."],
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-label uppercase tracking-wide text-fg-subtle">
          Decision needed
        </p>
        <h1 className="text-hero font-heading text-fg-default">{label}</h1>
        <p className="text-body text-fg-muted">
          For {childName}. We need a Yes or a No from you. Read the
          outcomes below and reply when you&apos;re ready.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <DisclosureCard
          audience="family"
          headline="If you say YES"
          summary={
            <ul className="space-y-2 list-disc pl-5">
              {aid.ifAgree.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          }
        />
        <DisclosureCard
          audience="family"
          headline="If you say NO"
          summary={
            <ul className="space-y-2 list-disc pl-5">
              {aid.ifRefuse.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          }
        />
      </div>

      {record.status === "received" ? (
        <RevokeConsentButton
          consentId={record.id}
          studentId={record.studentId}
        />
      ) : (
        <ConsentResponseForm consentId={record.id} studentId={record.studentId} />
      )}

      <p className="text-label text-fg-subtle">
        Need more time? You can come back to this anytime. If you have
        questions, contact your campus parent-support coordinator.
      </p>
    </div>
  );
}
