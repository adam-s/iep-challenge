import { DisclosureCard } from "@iep/ui";
import {
  AppShell,
  type NavSection,
} from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

interface OpenRow {
  id: string;
  studentName: string;
  requesterName: string;
  scope: string;
  description: string | null;
  requestedAt: Date;
  responseDueAt: Date | null;
  status: "received" | "producing";
}

export default async function RecordsRequestQueuePage() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);
  const services = await getServices();

  const allStudents = await services.students.listStudents(services.db, {
    limit: 1000,
  });
  const studentIds = allStudents.map((s) => s.id);
  const studentById = new Map(allStudents.map((s) => [s.id, s]));

  const open = studentIds.length
    ? await services.recordsRequests.listOpenForStudents(
        services.db,
        studentIds,
      )
    : [];

  // Resolve requester names in a single batched lookup.
  const requesterIds = Array.from(
    new Set(open.map((r) => r.requestingPartyPersonId)),
  );
  const requesters = requesterIds.length
    ? await services.directory.listUsersById(services.db, requesterIds)
    : [];
  const requesterById = new Map(requesters.map((u) => [u.id, u]));

  const now = Date.now();
  const rows: OpenRow[] = open.map((r) => {
    const s = studentById.get(r.studentId);
    const req = requesterById.get(r.requestingPartyPersonId);
    const requested = r.requestedRecords as {
      scope?: string;
      description?: string;
    };
    return {
      id: r.id,
      studentName: s ? `${s.givenName} ${s.familyName}` : r.studentId.slice(0, 8),
      requesterName: req
        ? `${req.givenName ?? ""} ${req.familyName ?? ""}`.trim() ||
          req.email ||
          "Unknown"
        : "Unknown",
      scope: requested.scope ?? "—",
      description: requested.description ?? null,
      requestedAt: r.requestedAt,
      responseDueAt: r.responseDueAt,
      status: r.status as "received" | "producing",
    };
  });

  const overdueCount = rows.filter(
    (r) => r.responseDueAt && r.responseDueAt.getTime() < now,
  ).length;
  const dueSoonCount = rows.filter((r) => {
    if (!r.responseDueAt) return false;
    const days = (r.responseDueAt.getTime() - now) / 86_400_000;
    return days >= 0 && days <= 7;
  }).length;

  const nav: NavSection[] = adminNav;

  return (
    <AppShell persona={persona} nav={nav}>
      <PageHeader
        eyebrow="Administrator · Records-access queue"
        title="Open records requests"
        description={`${rows.length} open · ${overdueCount} overdue · ${dueSoonCount} due in the next 7 days. Each request has a 45-day clock from receipt, and must be answered before any related meeting.`}
      />
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <div className="mb-6">
          <DisclosureCard
            audience="staff"
            headline="Why the 45-day clock exists"
            summary={
              <>
                Families have the right to inspect and review their
                child&rsquo;s education records. The district must answer
                without unnecessary delay, before any related meeting or
                hearing, and in no case more than 45 days after the
                request.
              </>
            }
            citation={{
              ref: "34 CFR §300.613 · OBL-047",
              text: "Each participating agency must permit parents to inspect and review any education records relating to their children that are collected, maintained, or used by the agency under this part. The agency must comply with a request without unnecessary delay and before any meeting regarding an IEP, or any hearing pursuant to §300.507 or §§300.530 through 300.532, or resolution session pursuant to §300.510, and in no case more than 45 days after the request has been made.",
            }}
          />
        </div>
        {rows.length === 0 ? (
          <p
            className="rounded-md border bg-white px-4 py-3 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            No open requests on file.
          </p>
        ) : (
          <ul
            className="overflow-hidden rounded-lg border bg-white"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            {rows.map((r, i) => (
              <Row key={r.id} row={r} firstInList={i === 0} now={now} />
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}

function Row({
  row,
  firstInList,
  now,
}: {
  row: OpenRow;
  firstInList: boolean;
  now: number;
}) {
  const due = row.responseDueAt;
  let urgency: "overdue" | "soon" | "ok" | "unscheduled" = "unscheduled";
  let dueLabel = "—";
  if (due) {
    const days = Math.ceil((due.getTime() - now) / 86_400_000);
    if (days < 0) {
      urgency = "overdue";
      dueLabel = `${-days}d overdue`;
    } else if (days <= 7) {
      urgency = "soon";
      dueLabel = days === 0 ? "due today" : `${days}d left`;
    } else {
      urgency = "ok";
      dueLabel = `${days}d left`;
    }
  }
  const urgencyPalette = (() => {
    switch (urgency) {
      case "overdue":
        return { bg: "#fbeeea", fg: "#7a2b18" };
      case "soon":
        return { bg: "#fbf3e0", fg: "#7a5a17" };
      case "ok":
        return { bg: "#eef0fb", fg: "var(--shell-accent)" as string };
      default:
        return { bg: "#f0f0f3", fg: "var(--shell-muted)" as string };
    }
  })();
  return (
    <li
      className="px-4 py-3"
      style={{
        borderTop: firstInList ? "none" : "1px solid var(--shell-hairline)",
      }}
    >
      <div className="flex items-baseline gap-4">
        <span
          className="font-mono text-[11px] tabular-nums shrink-0"
          style={{ color: "var(--shell-muted)", width: 96 }}
        >
          {row.requestedAt.toISOString().slice(0, 10)}
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <div style={{ color: "var(--shell-ink)" }}>
            {row.studentName}{" "}
            <span style={{ color: "var(--shell-muted)" }}>
              · requested by {row.requesterName}
            </span>
          </div>
          <div
            className="mt-0.5 text-[12px]"
            style={{ color: "var(--shell-muted)" }}
          >
            {row.scope.replaceAll("_", " ")}
            {row.description ? ` — ${row.description}` : ""}
          </div>
        </div>
        <span
          className="rounded-md px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]"
          style={{
            background: urgencyPalette.bg,
            color: urgencyPalette.fg,
          }}
        >
          {dueLabel}
        </span>
        <span
          className="rounded-md px-2 py-0.5 text-[11px]"
          style={{
            background: "#eef0fb",
            color: "var(--shell-accent)",
          }}
        >
          {row.status}
        </span>
      </div>
    </li>
  );
}
