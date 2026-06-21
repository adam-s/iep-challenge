// Due-process tracker (admin) — every signal that points at a
// potential or active state complaint, mediation, or hearing. The
// schema doesn't yet model `due_process_events` directly, so this
// surface reads the upstream signals that COULD escalate:
//
//   1. Refused or revoked consents — direct evidence of family
//      disagreement. A refused initial-evaluation consent or a
//      revoked consent for services is the most common precursor
//      to a state complaint under 34 CFR §300.508.
//   2. PWN refusals — `refuse_initiate` / `refuse_change` rows are
//      the district side of the same dispute: the action the district
//      declined to take, which the parent may then file on.
//
// Mediation, hearing, and resolution-window tracking sit in empty
// CalmCard slots until a `due_process_events` table lands. The
// disclosure-card at the bottom carries the verbatim regulation
// reference (OBL-019 / §300.506 / §300.508 / §300.510).
//
// Lift reference: prototypes/iep-app-shells/src/app/(app)/admin/due-process/page.tsx
// (funnel + filter shape). Pattern reference: apps/web/src/app/admin/pwns/page.tsx.

import { DisclosureCard } from "@iep/ui";
import { Gavel, HandHeart } from "lucide-react";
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

export default async function AdminDueProcessPage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const allStudents = await services.students.listStudents(services.db, {
    limit: 500,
  });
  const studentIds = allStudents.map((s) => s.id);
  const [consents, pwns] = await Promise.all([
    studentIds.length
      ? services.consents.listForStudents(services.db, studentIds)
      : Promise.resolve([]),
    services.pwns.list(services.db, { limit: 500 }),
  ]);

  const studentNameById = new Map(
    allStudents.map((s) => [s.id, `${s.givenName} ${s.familyName}`]),
  );

  // Signal #1: refused or revoked consents. Each row here is a family
  // that has formally said no — the seed of a complaint or mediation.
  const refusedConsents = consents.filter(
    (c) => c.status === "refused" || c.status === "revoked",
  );

  // Signal #2: district refusals via PWN. The parent's notice of
  // recourse rides on these.
  const refusalPwns = pwns.filter(
    (p) =>
      p.triggerEvent === "refuse_initiate" ||
      p.triggerEvent === "refuse_change",
  );

  // No schema yet for mediation / hearing / resolution-window — render
  // empty cards rather than fabricated rows.
  const openMediations: never[] = [];
  const scheduledHearings: never[] = [];

  const openCount =
    refusedConsents.length +
    refusalPwns.length +
    openMediations.length +
    scheduledHearings.length;

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Administrator · Due process"
        title="Open items, with their statutory clocks."
        description="Where the district is in dispute — refusals, revoked consent, and any active mediation or hearing. Sorted by the signal closest to filing."
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <CountsStrip
          cells={[
            {
              label: "Open signals",
              value: openCount,
              sub: "Consent refusals + district refusals.",
              accent: true,
            },
            {
              label: "Family refusals",
              value: refusedConsents.length,
              sub: "Refused or revoked consent.",
              warn: refusedConsents.length > 0,
            },
            {
              label: "District refusals",
              value: refusalPwns.length,
              sub: "PWN trigger = refuse.",
              warn: refusalPwns.length > 0,
            },
            {
              label: "Hearings scheduled",
              value: scheduledHearings.length,
              sub: "From the docket.",
            },
          ]}
        />

        <FamilyRefusalsSection
          rows={refusedConsents}
          studentNameById={studentNameById}
        />

        <DistrictRefusalsSection
          rows={refusalPwns}
          studentNameById={studentNameById}
        />

        <MediationSection rows={openMediations} />
        <HearingSection rows={scheduledHearings} />

        <div className="mt-9">
          <DisclosureCard
            audience="admin"
            headline="Where these clocks come from"
            summary={
              <span>
                Due-process timelines under IDEA — mediation, complaint
                resolution, and hearing windows.
              </span>
            }
            citation={{
              ref: "34 CFR §300.506 / §300.508 / §300.510 · OBL-019",
              text: "A parent or a public agency may file a due process complaint on any of the matters described in §300.503(a)(1) and (2) (relating to the identification, evaluation or educational placement of a child with a disability, or the provision of FAPE to the child).",
            }}
          />
        </div>
      </div>
    </AppShell>
  );
}

interface ConsentRow {
  id: string;
  studentId: string;
  status: string;
  consentType: string;
  revokedAt: Date | null;
  effectiveAt: Date | null;
  updatedAt: Date;
}

function FamilyRefusalsSection({
  rows,
  studentNameById,
}: {
  rows: ConsentRow[];
  studentNameById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Family refusals"
        subtitle={
          rows.length === 0
            ? "No consent refusals or revocations on record."
            : `${rows.length} ${rows.length === 1 ? "row" : "rows"} · refused or revoked consent`
        }
      />
      {rows.length === 0 ? (
        <CalmCard label="No items in this stage yet." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {rows.map((c, i) => {
            const stamp = c.revokedAt ?? c.effectiveAt ?? c.updatedAt;
            return (
              <li
                key={c.id}
                data-shows="due-process-row"
                data-queue-kind={`consent-${c.status}`}
                data-subject={c.id}
                style={{
                  borderTop:
                    i === 0 ? "none" : "1px solid var(--shell-hairline)",
                }}
              >
                <div className="flex items-baseline gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      {humanizeConsentType(c.consentType)}
                      <span style={{ color: "var(--shell-muted)" }}>
                        {" "}· {studentNameById.get(c.studentId) ?? c.studentId.slice(0, 8)}
                      </span>
                    </div>
                    <div
                      className="mt-0.5 text-xs"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {c.status === "revoked" ? "Revoked" : "Refused"}
                      {stamp
                        ? ` ${stamp.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                        : ""}
                    </div>
                  </div>
                  <StatusPill tone="warn" label={c.status} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface PwnRefusalRow {
  id: string;
  studentId: string;
  triggerEvent: string;
  triggerScope: string;
  status: string;
  deliveredAt: Date | null;
  createdAt: Date;
}

function DistrictRefusalsSection({
  rows,
  studentNameById,
}: {
  rows: PwnRefusalRow[];
  studentNameById: Map<string, string>;
}) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="District refusals"
        subtitle={
          rows.length === 0
            ? "No PWN refusals on record."
            : `${rows.length} ${rows.length === 1 ? "notice" : "notices"} · refuse_initiate or refuse_change`
        }
      />
      {rows.length === 0 ? (
        <CalmCard label="No items in this stage yet." />
      ) : (
        <ul
          className="overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          {rows.map((p, i) => {
            const stamp = p.deliveredAt ?? p.createdAt;
            return (
              <li
                key={p.id}
                data-shows="due-process-row"
                data-queue-kind={`pwn-${p.triggerEvent}`}
                data-subject={p.id}
                style={{
                  borderTop:
                    i === 0 ? "none" : "1px solid var(--shell-hairline)",
                }}
              >
                <a
                  href={`/admin/pwns/${p.id}`}
                  className="flex items-baseline gap-4 px-4 py-3 hover:bg-[#f6f7fb]"
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      Refused to {p.triggerEvent === "refuse_initiate" ? "initiate" : "change"}{" "}
                      <span style={{ color: "var(--shell-muted)" }}>
                        · {p.triggerScope}
                      </span>
                    </div>
                    <div
                      className="mt-0.5 text-xs"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {studentNameById.get(p.studentId) ?? p.studentId.slice(0, 8)} ·{" "}
                      {stamp
                        ? `${p.deliveredAt ? "Delivered" : "Drafted"} ${stamp.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                        : ""}
                    </div>
                  </div>
                  <StatusPill tone="warn" label={p.status} />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function MediationSection({ rows }: { rows: never[] }) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Open mediations"
        subtitle="Voluntary mediation with both parties consenting"
      />
      {rows.length === 0 ? (
        <CalmCard
          icon={<HandHeart size={14} strokeWidth={1.75} />}
          label="No items in this stage yet."
          sub="No mediation schema is wired up yet — mediation requests, mediator assignments, and resolution dates will surface here when the table lands."
        />
      ) : null}
    </section>
  );
}

function HearingSection({ rows }: { rows: never[] }) {
  return (
    <section className="mt-9">
      <SectionHeader
        title="Scheduled hearings"
        subtitle="Resolution window and hearing date"
      />
      {rows.length === 0 ? (
        <CalmCard
          icon={<Gavel size={14} strokeWidth={1.75} />}
          label="No items in this stage yet."
          sub="No hearing schema is wired up yet — filed complaints, resolution-period status, and hearing dockets will surface here when the table lands."
        />
      ) : null}
    </section>
  );
}

function CalmCard({
  label,
  sub,
  icon,
}: {
  label: string;
  sub?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-lg border bg-white px-5 py-5"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-start gap-3">
        {icon ? (
          <span
            aria-hidden
            className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
            style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
          >
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <div
            className="text-sm font-medium"
            style={{ color: "var(--shell-ink)" }}
          >
            {label}
          </div>
          {sub ? (
            <p
              className="mt-1 max-w-prose text-xs leading-relaxed"
              style={{ color: "var(--shell-muted)" }}
            >
              {sub}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StatusPill({
  tone,
  label,
}: {
  tone: "warn" | "neutral";
  label: string;
}) {
  const colors =
    tone === "warn"
      ? { bg: "#fbe7e7", color: "#a13434" }
      : { bg: "#eef0fb", color: "var(--shell-accent)" };
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
      style={{ background: colors.bg, color: colors.color }}
    >
      {label.replaceAll("_", " ")}
    </span>
  );
}

function humanizeConsentType(type: string): string {
  switch (type) {
    case "initial_evaluation":
      return "Initial evaluation consent";
    case "initial_services":
      return "Initial services consent";
    case "reevaluation":
      return "Reevaluation consent";
    case "amendment_without_meeting":
      return "Amendment-without-meeting consent";
    case "meeting_participation":
      return "Meeting participation consent";
    case "records_release":
      return "Records-release consent";
    case "outside_agency_participation":
      return "Outside-agency participation consent";
    default:
      return type.replaceAll("_", " ");
  }
}
