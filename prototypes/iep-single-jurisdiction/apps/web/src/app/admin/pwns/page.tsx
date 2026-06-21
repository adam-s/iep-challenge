import {
  PWN_STATUS_LABEL,
  SCOPE_PHRASE,
  TRIGGER_HEADLINE,
  type PwnStatus,
} from "@iep/domain/pwn";
import { STAFF_PWN_STATUS_INTENT, type Tone } from "@iep/domain/display";
import { actAttrs } from "@iep/ui";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { CountsStrip } from "../../../components/ui/counts-strip";
import { SectionHeader } from "../../../components/ui/section-header";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

export default async function AdminPwnQueue() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const [pwns, allStudents] = await Promise.all([
    services.pwns.list(services.db, { limit: 200 }),
    services.students.listStudents(services.db, { limit: 500 }),
  ]);

  const studentById = new Map(
    allStudents.map((s) => [s.id, `${s.givenName} ${s.familyName}`]),
  );

  // Bucket by status. Drafted = needs attention; delivered = waiting;
  // unacknowledged_after_window = window passed (compliance signal);
  // acknowledged = closed.
  const drafted = pwns.filter((p) => p.status === "drafted");
  const delivered = pwns.filter((p) => p.status === "delivered");
  const stale = pwns.filter(
    (p) => p.status === "unacknowledged_after_window",
  );
  const acknowledged = pwns.filter((p) => p.status === "acknowledged");

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · PWN queue"
        title="Every notice in the pipeline."
        description="Drafts the case manager hasn't sent yet, delivered notices waiting on parents, and notices that passed the response window without acknowledgment."
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <CountsStrip
          cells={[
            { label: "Drafted", value: drafted.length, sub: "Case manager's pen.", accent: true },
            { label: "Delivered", value: delivered.length, sub: "Awaiting acknowledgment." },
            { label: "Stale", value: stale.length, sub: "Window passed without ack.", warn: stale.length > 0 },
            { label: "Acknowledged", value: acknowledged.length, sub: "Closed." },
          ]}
        />
        <PwnSection
          title="Stale — window passed"
          subtitle={`${stale.length} notice${stale.length === 1 ? "" : "s"} need follow-up`}
          rows={stale}
          studentById={studentById}
        />
        <PwnSection
          title="Drafted"
          subtitle={`${drafted.length} not yet sent`}
          rows={drafted}
          studentById={studentById}
        />
        <PwnSection
          title="Delivered"
          subtitle={`${delivered.length} awaiting parent acknowledgment`}
          rows={delivered}
          studentById={studentById}
        />
        <PwnSection
          title="Acknowledged"
          subtitle={`${acknowledged.length} closed`}
          rows={acknowledged}
          studentById={studentById}
        />
      </div>
    </AppShell>
  );
}

interface PwnRow {
  id: string;
  studentId: string;
  status: string;
  triggerEvent: string;
  triggerScope: string;
  deliveredAt: Date | null;
  acknowledgedAt: Date | null;
}

function PwnSection({
  title,
  subtitle,
  rows,
  studentById,
}: {
  title: string;
  subtitle: string;
  rows: PwnRow[];
  studentById: Map<string, string>;
}) {
  if (rows.length === 0) return null;
  return (
    <section className="mt-9">
      <SectionHeader title={title} subtitle={subtitle} />
      <ul
        className="overflow-hidden rounded-lg border bg-white"
        style={{ borderColor: "var(--shell-hairline)" }}
      >
        {rows.map((p, i) => (
          <li
            key={p.id}
            data-shows="queue-item"
            data-queue-kind={`pwn-${p.status}`}
            data-subject={p.id}
            style={{
              borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
            }}
          >
            <a
              href={`/admin/pwns/${p.id}`}
              {...actAttrs("pwn.open", { subjectId: p.id })}
              className="flex items-baseline gap-4 px-4 py-3 hover:bg-[#f6f7fb]"
            >
              <div className="min-w-0 flex-1">
                <div
                  className="text-sm font-medium"
                  style={{ color: "var(--shell-ink)" }}
                >
                  {TRIGGER_HEADLINE[p.triggerEvent as keyof typeof TRIGGER_HEADLINE] ?? p.triggerEvent}{" "}
                  <span style={{ color: "var(--shell-muted)" }}>
                    · {SCOPE_PHRASE[p.triggerScope as keyof typeof SCOPE_PHRASE] ?? p.triggerScope}
                  </span>
                </div>
                <div
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {studentById.get(p.studentId) ?? p.studentId.slice(0, 8)} ·{" "}
                  {timestampLine(p)}
                </div>
              </div>
              <PwnStatusBadge status={p.status as PwnStatus} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PwnStatusBadge({ status }: { status: PwnStatus }) {
  const tone = STAFF_PWN_STATUS_INTENT[status];
  const { bg, color } = toneColors(tone);
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: bg, color }}
    >
      {PWN_STATUS_LABEL[status]}
    </span>
  );
}

function toneColors(tone: Tone): { bg: string; color: string } {
  switch (tone) {
    case "warning":
      return { bg: "#fbe7e7", color: "#a13434" };
    case "success":
      return { bg: "#eaf7f0", color: "#1f6b3a" };
    case "neutral":
      return { bg: "#eef0fb", color: "var(--shell-accent)" };
    case "muted":
    default:
      return { bg: "#f0f0f3", color: "var(--shell-muted)" };
  }
}

function timestampLine(p: PwnRow): string {
  if (p.acknowledgedAt) {
    return `Acknowledged ${p.acknowledgedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  }
  if (p.deliveredAt) {
    return `Delivered ${p.deliveredAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  }
  return "Not yet delivered";
}

