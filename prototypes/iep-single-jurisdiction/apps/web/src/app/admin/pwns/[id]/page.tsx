import {
  PWN_DELIVERY_CHANNELS,
  PWN_STATUS_LABEL,
  SCOPE_PHRASE,
  TRIGGER_HEADLINE,
  type PwnStatus,
} from "@iep/domain/pwn";
import { STAFF_PWN_STATUS_INTENT, type Tone } from "@iep/domain/display";
import { actAttrs } from "@iep/ui";
import { ArrowLeft, Mail } from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  type NavSection,
} from "../../../../components/shell/app-shell";
import { PageHeader } from "../../../../components/shell/page-header";
import { adminNav } from "../../../../lib/admin-nav";
import { getServices } from "../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../lib/persona";
import { sendPwnAction } from "./actions";

interface RouteParams {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ ok?: string; error?: string }>;
}

const CHANNEL_LABEL: Record<(typeof PWN_DELIVERY_CHANNELS)[number], string> = {
  mail: "Postal mail",
  email: "Email",
  portal: "Family portal",
  in_person: "In person",
};

export default async function AdminPwnDetailPage({
  params,
  searchParams,
}: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const { id: pwnId } = await params;
  const search = searchParams ? await searchParams : undefined;
  const services = await getServices();

  const pwn = await services.pwns.get(services.db, pwnId);
  if (!pwn) notFound();

  const student = await services.students.getStudent(
    services.db,
    pwn.studentId,
  );

  const nav: NavSection[] = adminNav;
  const canSend = pwn.status === "drafted";
  const tone = STAFF_PWN_STATUS_INTENT[pwn.status as PwnStatus];

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · PWN detail"
        title={
          student
            ? `${student.givenName} ${student.familyName}`
            : "Unknown student"
        }
        description={`${TRIGGER_HEADLINE[pwn.triggerEvent as keyof typeof TRIGGER_HEADLINE] ?? pwn.triggerEvent} · ${SCOPE_PHRASE[pwn.triggerScope as keyof typeof SCOPE_PHRASE] ?? pwn.triggerScope}`}
        actions={
          <a
            href="/admin/pwns"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to PWN queue
          </a>
        }
      />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        {search?.ok === "delivered" ? (
          <p
            className="rounded-md border px-3 py-2 text-[12px]"
            style={{
              borderColor: "rgba(31,107,58,0.32)",
              background: "#eaf7f0",
              color: "#1f6b3a",
            }}
          >
            Marked delivered. Status is now &quot;delivered&quot; — the
            parent will see it on their family portal.
          </p>
        ) : null}
        {search?.error ? (
          <p
            className="rounded-md border px-3 py-2 text-[12px]"
            style={{
              borderColor: "rgba(168,68,43,0.32)",
              background: "#fbeeea",
              color: "#7a2b18",
            }}
          >
            {search.error}
          </p>
        ) : null}

        <section
          className="rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div className="flex items-baseline justify-between gap-4">
            <h3
              className="text-sm font-semibold"
              style={{ color: "var(--shell-ink)" }}
            >
              Status
            </h3>
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
              style={toneColors(tone)}
            >
              {PWN_STATUS_LABEL[pwn.status as PwnStatus]}
            </span>
          </div>
          <dl
            className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-[12px]"
            style={{ color: "var(--shell-muted)" }}
          >
            <dt>Drafted</dt>
            <dd style={{ color: "var(--shell-ink)" }}>
              {pwn.createdAt.toISOString().slice(0, 10)}
            </dd>
            <dt>Delivered</dt>
            <dd style={{ color: "var(--shell-ink)" }}>
              {pwn.deliveredAt
                ? `${pwn.deliveredAt.toISOString().slice(0, 10)} · ${pwn.deliveryChannel ?? "—"}`
                : "—"}
            </dd>
            <dt>Acknowledged</dt>
            <dd style={{ color: "var(--shell-ink)" }}>
              {pwn.acknowledgedAt
                ? pwn.acknowledgedAt.toISOString().slice(0, 10)
                : "—"}
            </dd>
            <dt>Parent language</dt>
            <dd style={{ color: "var(--shell-ink)" }}>{pwn.parentLanguage}</dd>
          </dl>
        </section>

        <section
          className="rounded-lg border bg-white p-5"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <h3
            className="text-sm font-semibold"
            style={{ color: "var(--shell-ink)" }}
          >
            §300.503(b) content
          </h3>
          <dl
            className="mt-3 space-y-3 text-sm"
            style={{ color: "var(--shell-muted)" }}
          >
            <Field label="Action proposed / refused" value={pwn.actionDescription} />
            <Field label="Rationale" value={pwn.rationale} />
            <Field
              label="Procedural safeguards statement"
              value={pwn.proceduralSafeguardsStatement}
            />
            <Field
              label="Where parents can get help"
              value={pwn.parentAssistanceSources}
            />
            <Field
              label="Other relevant factors"
              value={pwn.otherRelevantFactors}
            />
          </dl>
        </section>

        {canSend ? (
          <section
            className="rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-accent)" }}
            >
              <Mail size={11} strokeWidth={1.75} />
              OBL-014 · Deliver notice
            </div>
            <h3
              className="mt-2 text-sm font-semibold"
              style={{ color: "var(--shell-ink)" }}
            >
              Pick a channel and mark delivered.
            </h3>
            <p
              className="mt-1 text-[12px]"
              style={{ color: "var(--shell-muted)" }}
            >
              The state-machine gate validates the transition server-side;
              an invalid status will be refused.
            </p>
            <form
              action={sendPwnAction.bind(null, pwn.id)}
              className="mt-4 flex flex-wrap items-end gap-3"
            >
              <label className="text-sm">
                <span
                  className="block text-[11px] uppercase tracking-[0.06em]"
                  style={{ color: "var(--shell-muted)" }}
                >
                  Delivery channel
                </span>
                <select
                  name="deliveryChannel"
                  required
                  defaultValue="email"
                  className="mt-1 rounded-md border bg-white px-3 py-2 text-sm"
                  style={{
                    borderColor: "var(--shell-hairline)",
                    color: "var(--shell-ink)",
                  }}
                >
                  {PWN_DELIVERY_CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {CHANNEL_LABEL[c]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                {...actAttrs("pwn.send", { subjectId: pwn.id })}
                className="rounded-md px-4 py-2 text-sm font-medium"
                style={{ background: "var(--shell-ink)", color: "white" }}
              >
                Mark delivered →
              </button>
            </form>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}

function Field({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div>
      <dt
        className="text-[11px] uppercase tracking-[0.06em]"
        style={{ color: "var(--shell-muted)" }}
      >
        {label}
      </dt>
      <dd
        className="mt-0.5"
        style={{ color: value ? "var(--shell-ink)" : "var(--shell-muted)" }}
      >
        {value ?? "—"}
      </dd>
    </div>
  );
}

function toneColors(tone: Tone): { background: string; color: string } {
  switch (tone) {
    case "warning":
      return { background: "#fbe7e7", color: "#a13434" };
    case "success":
      return { background: "#eaf7f0", color: "#1f6b3a" };
    case "neutral":
      return { background: "#eef0fb", color: "var(--shell-accent)" };
    case "muted":
    default:
      return { background: "#f0f0f3", color: "var(--shell-muted)" };
  }
}
