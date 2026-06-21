import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { JustificationTrail } from "@/components/entity/JustificationTrail";
import { AcknowledgeNoticeButton } from "@/components/entity/AcknowledgeNoticeButton";
import { getActiveTenantId } from "@/db/queries/tenant";
import { resolveRecipients } from "@/db/queries/notify";
import { getActingPersona } from "@/lib/rights/persona";

type NoticeStatus = "none" | "pending" | "delivered" | "acknowledged" | "failed";

const STATUS_LABEL: Record<NoticeStatus, string> = {
  none: "no notice sent",
  pending: "pending",
  delivered: "delivered, not acknowledged",
  acknowledged: "acknowledged",
  failed: "delivery failed",
};

const STATUS_TONE: Record<NoticeStatus, string> = {
  none: "border-rose-300 bg-rose-50 text-rose-900",
  pending: "border-amber-300 bg-amber-50 text-amber-900",
  delivered: "border-amber-300 bg-amber-50 text-amber-900",
  acknowledged: "border-emerald-300 bg-emerald-50 text-emerald-900",
  failed: "border-rose-300 bg-rose-50 text-rose-900",
};

export default async function NotifyResolver({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const persona = await getActingPersona();

  let resolution;
  try {
    resolution = await resolveRecipients(tenantId, id);
  } catch {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Recipient resolver
        </p>
        <h2 className="text-2xl font-semibold tracking-tight">
          Who needs to know about{" "}
          <Link
            href={`/students/${resolution.studentId}`}
            className="underline-offset-2 hover:underline"
          >
            {resolution.studentName}
          </Link>
          &apos;s plan?
        </h2>
        <p className="text-sm text-muted-foreground">
          Recipient set is derived from{" "}
          <code className="font-mono text-[11px]">MUST_BE_INFORMED_OF</code> ∪{" "}
          <code className="font-mono text-[11px]">RESPONSIBLE_FOR</code> edges.
          The chain that justifies each recipient is shown below — no routing
          is configured by hand.
        </p>
        <Link
          href={`/ieps/${id}`}
          className="text-sm underline-offset-2 hover:underline"
        >
          ← Back to IEP version
        </Link>
      </div>

      {resolution.recipients.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No stored responsibility edges for this version.
        </p>
      )}

      <div className="space-y-3">
        {resolution.recipients.map((r) => (
          <Card key={r.personId}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-medium">
                    <Link
                      href={`/people/${r.personId}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {r.personName}
                    </Link>
                  </CardTitle>
                  <CardDescription>{r.email ?? "—"}</CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className={STATUS_TONE[r.notice.status] ?? ""}
                >
                  {STATUS_LABEL[r.notice.status] ?? r.notice.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <ul className="ml-5 list-disc text-xs text-muted-foreground">
                {r.reasons.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
              <JustificationTrail edges={r.justification} />
              {r.notice.status !== "none" && (
                <div className="text-[11px] text-muted-foreground">
                  {r.notice.deliveredAt && (
                    <span>
                      Delivered{" "}
                      {new Date(r.notice.deliveredAt).toLocaleDateString()}
                      {" · "}
                    </span>
                  )}
                  {r.notice.acknowledgedAt && (
                    <span>
                      Acknowledged{" "}
                      {new Date(r.notice.acknowledgedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              )}
              {persona.personId === r.personId &&
                r.notice.status !== "acknowledged" &&
                r.notice.id && (
                  <div className="pt-1">
                    <AcknowledgeNoticeButton
                      noticeId={r.notice.id}
                      isVisible
                    />
                  </div>
                )}
            </CardContent>
          </Card>
        ))}
      </div>

      {resolution.consents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Consents on file</CardTitle>
            <CardDescription>
              Consent gates that may affect outside-agency or non-default
              communication routing. v1 displays the rows; gating is unimplemented.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {resolution.consents.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded border bg-card px-3 py-2"
              >
                <span>
                  {c.consentType.replace(/_/g, " ")}{" "}
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({c.status})
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {c.effectiveAt
                    ? new Date(c.effectiveAt).toLocaleDateString()
                    : "—"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
