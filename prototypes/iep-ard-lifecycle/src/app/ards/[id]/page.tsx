import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getActiveTenantId } from "@/db/queries/tenant";
import { getArdById } from "@/db/queries/ards";
import { StateChartView } from "@/components/viz/StateChartView";
import { MACHINE_LEGAL_ANCHOR } from "@/lib/viz/machines-registry";

export const dynamic = "force-dynamic";

export default async function ArdDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenantId = await getActiveTenantId();
  const ard = await getArdById(tenantId, id);
  if (!ard) notFound();

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/ards"
            className="text-xs text-muted-foreground underline-offset-2 hover:underline"
          >
            ← All ARDs
          </Link>
          <h2 className="text-2xl font-semibold tracking-tight">{ard.studentName}</h2>
          <p className="text-sm text-muted-foreground">
            ARD subtype <code className="font-mono">{ard.subtype}</code> · current state{" "}
            <code className="font-mono">{ard.currentState}</code>
          </p>
          <p className="text-xs font-mono text-muted-foreground">
            {MACHINE_LEGAL_ANCHOR["ard-lifecycle"]}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 text-xs text-muted-foreground">
          {ard.scenarioSlug ? (
            <Link
              href={`/scenarios/${ard.scenarioSlug}`}
              className="rounded-full border bg-card px-3 py-1 underline-offset-2 hover:underline"
            >
              Play scenario: {ard.scenarioSlug}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-start">
        <Card className="flex-1 min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Lifecycle chart</CardTitle>
            <CardDescription>
              {ard.trajectory.length} transition{ard.trajectory.length === 1 ? "" : "s"}{" "}
              fired, {ard.events.length} audit event{ard.events.length === 1 ? "" : "s"}{" "}
              total
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StateChartView
              subject={{
                kind: "state-chart",
                id: `ard-lifecycle:${ard.meetingId}`,
                label: ard.studentName,
                machineId: "ard-lifecycle",
                currentState: ard.currentState,
                trajectory: ard.trajectory,
                legalAnchor: MACHINE_LEGAL_ANCHOR["ard-lifecycle"],
              }}
            />
          </CardContent>
        </Card>

        <div className="w-full shrink-0 space-y-4 2xl:w-[320px]">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quorum</CardTitle>
              <CardDescription>
                Required roles for this ARD ({ard.subtype.replace(/_/g, " ")})
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {ard.requiredRoles.map((role) => {
                const p = ard.participants.find((pp) => pp.role === role);
                const status = p?.signatureAt
                  ? "signed"
                  : p?.confirmedAt
                    ? "attended"
                    : p?.excusedAt && p?.excusedInputProvided
                      ? "excused with input"
                      : "missing";
                return (
                  <div
                    key={role}
                    className="flex items-center justify-between gap-2 rounded border bg-muted/30 px-2 py-1.5"
                  >
                    <span className="font-mono text-xs">{role}</span>
                    <span className="text-xs text-muted-foreground">{status}</span>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Meeting metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-xs text-muted-foreground">
              <Row label="Notice sent" value={fmt(ard.noticeSentAt)} />
              <Row label="Recess started" value={fmt(ard.recessStartedAt)} />
              <Row label="Recess ends" value={fmt(ard.recessEndsAt)} />
              <Row label="Forced impl" value={fmt(ard.forcedImplementationAt)} />
              <Row
                label="Active physical danger"
                value={String(Boolean(ard.metadata.activePhysicalDanger))}
              />
              <Row
                label="Expellable offense"
                value={String(Boolean(ard.metadata.expellableOffense))}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audit log</CardTitle>
          <CardDescription>
            Every audit event written to <code>audit_logs</code> for this meeting.
            The machine replay above is derived from this list.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-xs">
          {ard.events.length === 0 ? (
            <p className="text-muted-foreground">No audit events yet.</p>
          ) : (
            <ol className="space-y-1">
              {ard.events.map((e) => (
                <li
                  key={e.id}
                  className="flex items-baseline justify-between gap-2 border-l-2 border-muted-foreground/20 pl-3 font-mono"
                >
                  <span className="text-muted-foreground">
                    {e.occurredAt.toISOString().slice(0, 19).replace("T", " ")}
                  </span>
                  <span className="flex-1">{e.action}</span>
                  {e.metadata?.stepTitle ? (
                    <span className="text-muted-foreground">
                      {String(e.metadata.stepTitle)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {ard.ignored.length > 0 ? (
        <Card className="border-amber-400/60">
          <CardHeader>
            <CardTitle className="text-base">Guards rejected</CardTitle>
            <CardDescription>
              Audit events that hit the DB but the machine refused. The chart
              correctly did not advance.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            {ard.ignored.map((ig, i) => (
              <div key={i} className="font-mono">
                <span className="text-muted-foreground">
                  {new Date(ig.at).toISOString().slice(0, 19).replace("T", " ")}
                </span>
                <span className="ml-2">{ig.action}</span>
                <span className="ml-2 text-muted-foreground">— {ig.reason}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span>{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}

function fmt(d: Date | null): string {
  if (!d) return "—";
  return d.toISOString().slice(0, 19).replace("T", " ");
}
