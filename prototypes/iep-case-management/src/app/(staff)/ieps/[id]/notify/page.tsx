import { resolveRecipients } from "@/db/queries/notify";
import { getActiveTenantId } from "@/db/queries/tenant";
import {
  PrReviewersList,
  type ReviewerRow,
  type ReviewerStatus,
} from "@/components/primitives";
import { SendNoticeButton } from "./SendNoticeButton";

export default async function NotifyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const resolution = await resolveRecipients(tenantId, id);

  const rows: ReviewerRow[] = resolution.recipients.map((r) => {
    const status: ReviewerStatus = mapStatus(r.notice.status);
    const detail =
      r.notice.acknowledgedAt
        ? `Acknowledged ${formatAbsolute(r.notice.acknowledgedAt)}`
        : r.notice.deliveredAt
          ? `Sent ${formatAbsolute(r.notice.deliveredAt)} · no response`
          : r.notice.status === "failed"
            ? "Delivery failed — try again"
            : "Notice not yet sent";
    const showAction =
      r.notice.status === "delivered" ||
      r.notice.status === "failed" ||
      r.notice.status === "none" ||
      r.notice.status === "pending";
    const buttonLabel =
      r.notice.status === "delivered" || r.notice.status === "failed"
        ? "Resend"
        : "Send";
    return {
      name: r.personName,
      roleLabel: prettyReason(r.reasons[0]),
      status,
      detail,
      actionNode: showAction ? (
        <SendNoticeButton
          iepVersionId={id}
          recipientPersonId={r.personId}
          label={buttonLabel}
        />
      ) : undefined,
    };
  });

  return (
    <div className="mx-auto w-full max-w-[80rem] space-y-6 px-6 py-6">
      <header className="space-y-1">
        <h1 className="text-hero font-heading text-fg-default">
          Notify the team
        </h1>
        <p className="text-body text-fg-muted">
          Everyone who must be informed of {resolution.studentName}&apos;s plan.
          Acknowledgement is required before the implementation clock starts.
        </p>
      </header>

      <PrReviewersList
        heading="Recipients"
        rows={rows}
        emptyLabel="No one needs to be informed of this version yet."
      />
    </div>
  );
}

function mapStatus(s: string): ReviewerStatus {
  switch (s) {
    case "acknowledged":
      return "acknowledged";
    case "delivered":
      return "sent";
    case "pending":
      return "pending";
    case "failed":
      return "failed";
    default:
      return "pending";
  }
}

function formatAbsolute(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

const REASON_LABEL: Record<string, string> = {
  MUST_BE_INFORMED_OF: "Implementer of this plan",
  RESPONSIBLE_FOR: "Owns an obligation in this plan",
  TEACHES: "Teaches the student",
  PROVIDES_SERVICE_TO: "Provides services to the student",
  CASE_MANAGES: "Case manager",
  IS_LEGAL_PARTY_FOR: "Parent or legal guardian",
};

function prettyReason(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  // Reasons may come back as "PREDICATE this IEP version" or just predicate.
  const predicate = raw.split(/\s+/)[0];
  return REASON_LABEL[predicate] ?? raw;
}
