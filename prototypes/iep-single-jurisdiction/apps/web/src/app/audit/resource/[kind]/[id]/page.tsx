import type { NodeKind } from "@iep/domain/rights";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { AppShell } from "../../../../../components/shell/app-shell";
import { PageHeader } from "../../../../../components/shell/page-header";
import { auditorNav as nav } from "../../../../../lib/auditor-nav";
import { getServices } from "../../../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../../../lib/persona";

const NODE_KINDS: NodeKind[] = [
  "person",
  "student",
  "org_unit",
  "section",
  "student_group",
  "iep_version",
  "goal",
  "support",
  "service_plan",
  "task",
  "evidence",
  "communication_thread",
  "consent_record",
  "meeting",
];

interface RouteParams {
  params: Promise<{ kind: string; id: string }>;
}

export default async function AuditResourcePage({ params }: RouteParams) {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["auditor", "administrator"]);

  const { kind: rawKind, id } = await params;
  if (!NODE_KINDS.includes(rawKind as NodeKind)) notFound();
  const kind = rawKind as NodeKind;

  const services = await getServices();
  const [auditRows, domainRows] = await Promise.all([
    services.audit.list(services.db, {
      resourceKind: kind,
      resourceId: id,
      limit: 200,
    }),
    services.audit.listEventsForAggregate(services.db, kind, id),
  ]);

  // Resolve a friendly resource label.
  let resourceLabel: string;
  if (kind === "student") {
    const s = await services.students.getStudent(services.db, id);
    resourceLabel = s ? `${s.givenName} ${s.familyName}` : id.slice(0, 8);
  } else if (kind === "person") {
    const users = await services.directory.listUsersById(services.db, [id]);
    const u = users[0];
    resourceLabel = u ? `${u.givenName} ${u.familyName}` : id.slice(0, 8);
  } else {
    resourceLabel = id;
  }

  // Actor lookup for the audit feed.
  const actorIds = Array.from(
    new Set(
      auditRows
        .map((a) => a.actorPersonId)
        .filter((aid): aid is string => Boolean(aid)),
    ),
  );
  const actors = actorIds.length
    ? await services.directory.listUsersById(services.db, actorIds)
    : [];
  const actorById = new Map(
    actors.map((u) => [u.id, `${u.givenName} ${u.familyName}`]),
  );

  // Merge + sort by occurredAt desc.
  type TimelineEntry =
    | {
        kind: "audit";
        id: string;
        occurredAt: Date;
        action: string;
        actorPersonId: string | null;
      }
    | {
        kind: "domain";
        id: string;
        occurredAt: Date;
        eventType: string;
      };
  const merged: TimelineEntry[] = [
    ...auditRows.map(
      (a): TimelineEntry => ({
        kind: "audit",
        id: a.id,
        occurredAt: a.occurredAt,
        action: a.action,
        actorPersonId: a.actorPersonId,
      }),
    ),
    ...domainRows.map(
      (d): TimelineEntry => ({
        kind: "domain",
        id: d.id,
        occurredAt: d.occurredAt,
        eventType: d.eventType,
      }),
    ),
  ].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow={`Auditor · ${kindLabel(kind)}`}
        title={resourceLabel}
        description={`${merged.length} events on this ${kindLabel(kind).toLowerCase()}. Audit-log entries and domain events combined, newest first.`}
        actions={
          <a
            href="/audit"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ArrowLeft size={13} strokeWidth={1.75} />
            Back to log
          </a>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-8 md:py-8">
        <Counts
          auditCount={auditRows.length}
          domainCount={domainRows.length}
        />
        <Timeline merged={merged} actorById={actorById} />
      </div>
    </AppShell>
  );
}

function Counts({
  auditCount,
  domainCount,
}: {
  auditCount: number;
  domainCount: number;
}) {
  return (
    <section
      className="mb-7 grid grid-cols-2 overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <Cell label="Audit-log entries" value={auditCount} accent />
      <Cell label="Domain events" value={domainCount} />
    </section>
  );
}

function Cell({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div
      className="border-r px-5 py-4 last:border-r-0"
      style={{
        borderColor: "var(--shell-hairline)",
        background: accent ? "#fafaff" : "#ffffff",
      }}
    >
      <div
        className="text-[10px] font-medium uppercase tracking-[0.14em]"
        style={{
          color: accent ? "var(--shell-accent)" : "var(--shell-muted)",
        }}
      >
        {label}
      </div>
      <div className="mt-1">
        <span
          className="font-mono text-2xl font-semibold tabular-nums"
          style={{ color: "var(--shell-ink)" }}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

type TimelineEntry =
  | {
      kind: "audit";
      id: string;
      occurredAt: Date;
      action: string;
      actorPersonId: string | null;
    }
  | { kind: "domain"; id: string; occurredAt: Date; eventType: string };

function Timeline({
  merged,
  actorById,
}: {
  merged: TimelineEntry[];
  actorById: Map<string, string>;
}) {
  if (merged.length === 0) {
    return (
      <div
        className="rounded-lg border bg-white px-4 py-6 text-center text-sm"
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
        }}
      >
        No events on this resource yet.
      </div>
    );
  }
  return (
    <ol
      className="overflow-hidden rounded-lg border bg-white"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      {merged.map((e, i) => (
        <li
          key={`${e.kind}-${e.id}`}
          className="flex items-baseline gap-4 px-4 py-3"
          style={{
            borderTop: i === 0 ? "none" : "1px solid var(--shell-hairline)",
          }}
        >
          <span
            className="w-28 shrink-0 font-mono text-[11px] tabular-nums"
            style={{ color: "var(--shell-muted)" }}
          >
            {e.occurredAt.toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm" style={{ color: "var(--shell-ink)" }}>
              {e.kind === "audit"
                ? prettyAction(e.action)
                : prettyAction(e.eventType)}
            </div>
            <div
              className="mt-0.5 text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              {e.kind === "audit" ? (
                <>
                  {e.actorPersonId
                    ? (actorById.get(e.actorPersonId) ?? "Unknown actor")
                    : "system"}{" "}
                  · audit_log
                </>
              ) : (
                "domain_event"
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function kindLabel(kind: NodeKind): string {
  switch (kind) {
    case "iep_version":
      return "IEP version";
    case "org_unit":
      return "Org unit";
    case "student_group":
      return "Student group";
    case "service_plan":
      return "Service plan";
    case "communication_thread":
      return "Communication thread";
    case "consent_record":
      return "Consent";
    default:
      return kind[0].toUpperCase() + kind.slice(1);
  }
}

function prettyAction(action: string): string {
  const [ns, ...rest] = action.split(".");
  const verb = rest.join(".").replaceAll("_", " ");
  const prefix =
    ns.toUpperCase() === ns
      ? ns.toUpperCase()
      : ns[0]?.toUpperCase() + ns.slice(1);
  return verb ? `${prefix}: ${verb}` : prefix;
}
