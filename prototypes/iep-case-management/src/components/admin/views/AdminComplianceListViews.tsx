import Link from "next/link";
import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminDataTable, type AdminColumn, type AdminTableState } from "../AdminDataTable";
import type {
  AdminConsentRow,
  AdminRecordsRow,
  AdminSection504Row,
  AdminSurrogateRow,
} from "@/db/queries/admin-tables/compliance";
import type { AdminAuditRow } from "@/db/queries/admin-tables/audit";

// Plain-text student name. The row is wrapped in a Link by AdminDataTable
// (via rowHref) — putting another <Link> inside the cell produces nested
// <a> tags which React 19 rejects with a hydration error.
const studentLink = (row: { studentName: string }) => (
  <span className="font-medium text-zinc-900 dark:text-zinc-100">
    {row.studentName}
  </span>
);

const date = (d: Date | string | null) =>
  d ? <span className="tabular-nums">{new Date(d).toLocaleDateString()}</span> : <span className="text-zinc-400">—</span>;

const pill = (text: string, tone: "neutral" | "amber" | "emerald" | "rose" | "indigo" = "neutral") => {
  const cls =
    tone === "amber"
      ? "bg-amber-100 text-amber-900"
      : tone === "emerald"
        ? "bg-emerald-100 text-emerald-900"
        : tone === "rose"
          ? "bg-rose-100 text-rose-900"
          : tone === "indigo"
            ? "bg-indigo-100 text-indigo-900"
            : "bg-zinc-100 text-zinc-700";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${cls}`}>
      {text}
    </span>
  );
};

// ---- Records requests ----
const RECORDS_COLS: AdminColumn<AdminRecordsRow>[] = [
  { key: "student", header: "Student", render: studentLink },
  {
    key: "requester",
    header: "Requested by",
    render: (r) => r.requestingPartyName ?? <span className="text-zinc-400">—</span>,
  },
  { key: "status", header: "Status", sortable: true, render: (r) => pill(r.status) },
  { key: "requested_at", header: "Requested", render: (r) => date(r.requestedAt) },
  { key: "response_due", header: "Due", sortable: true, render: (r) => date(r.responseDueAt) },
  { key: "responded", header: "Responded", render: (r) => date(r.respondedAt) },
];

export function AdminRecordsListView(props: {
  rows: AdminRecordsRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Records requests"
        subtitle={`${props.total.toLocaleString()} request${props.total === 1 ? "" : "s"}. 45-day clock under §300.613 (or before next meeting, whichever is sooner).`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Records" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={RECORDS_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/records"
          rowHref={(r) => `/ops/students/${r.studentId}`}
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}

// ---- Consents ----
const CONSENT_COLS: AdminColumn<AdminConsentRow>[] = [
  { key: "student", header: "Student", render: studentLink },
  { key: "consent_type", header: "Type", sortable: true, render: (r) => pill(r.consentType, "indigo") },
  {
    key: "consenting_party",
    header: "Consenting party",
    render: (r) => (
      <span>
        {r.consentingPartyName ?? <span className="text-zinc-400">—</span>}
        <span className="ml-2 text-[10px] uppercase tracking-wider text-zinc-500">
          {r.consentingPartyKind}
        </span>
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    sortable: true,
    render: (r) =>
      pill(
        r.status,
        r.status === "granted"
          ? "emerald"
          : r.status === "revoked"
            ? "rose"
            : "amber",
      ),
  },
  { key: "effective_at", header: "Effective", render: (r) => date(r.effectiveAt) },
  { key: "revoked_at", header: "Revoked", render: (r) => date(r.revokedAt) },
];

export function AdminConsentsListView(props: {
  rows: AdminConsentRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Consents"
        subtitle={`${props.total.toLocaleString()} consent record${props.total === 1 ? "" : "s"}. §300.300 mandates PWN must precede consent — chained via preceding_pwn_id.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Consents" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={CONSENT_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/consents"
          rowHref={(r) => `/ops/students/${r.studentId}`}
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}

// ---- §504 ----
const S504_COLS: AdminColumn<AdminSection504Row>[] = [
  { key: "student", header: "Student", render: studentLink },
  { key: "basis", header: "Basis", render: (r) => r.handicapBasis },
  { key: "limited", header: "Major life activity", render: (r) => r.majorLifeActivityLimited },
  { key: "effective_at", header: "Effective", render: (r) => date(r.effectiveAt) },
  {
    key: "next_reevaluation",
    header: "Next reevaluation",
    render: (r) => date(r.nextReevaluationDueAt),
  },
  {
    key: "next_review",
    header: "Annual review",
    sortable: true,
    render: (r) => date(r.nextAnnualReviewAt),
  },
  {
    key: "coordinator",
    header: "Coordinator",
    render: (r) => r.coordinatorName ?? <span className="text-zinc-400">—</span>,
  },
];

export function AdminSection504ListView(props: {
  rows: AdminSection504Row[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="§504 plans"
        subtitle={`${props.total.toLocaleString()} active §504 plan${props.total === 1 ? "" : "s"} (504-only students; dual eligibility carries accommodations in the IEP).`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "§504" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={S504_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/section-504"
          rowHref={(r) => `/ops/students/${r.studentId}`}
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}

// ---- Surrogates ----
const SURR_COLS: AdminColumn<AdminSurrogateRow>[] = [
  { key: "student", header: "Student", render: studentLink },
  {
    key: "surrogate",
    header: "Surrogate parent",
    render: (r) => (
      <Link
        href={`/ops/families/${r.surrogatePersonId}`}
        className="text-indigo-600 hover:text-indigo-700"
      >
        {r.surrogateName}
      </Link>
    ),
  },
  { key: "start_at", header: "Start", render: (r) => date(r.startAt) },
  {
    key: "end_at",
    header: "End",
    render: (r) =>
      r.endAt ? (
        <span className="tabular-nums text-zinc-500">{new Date(r.endAt).toLocaleDateString()}</span>
      ) : (
        pill("active", "emerald")
      ),
  },
];

export function AdminSurrogatesListView(props: {
  rows: AdminSurrogateRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Surrogate appointments"
        subtitle={`${props.total.toLocaleString()} surrogate-parent appointment${props.total === 1 ? "" : "s"} on file (§300.519). To start a new appointment, use /admin/surrogate/new.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Surrogates" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={SURR_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/surrogates"
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}

// ---- Audit log (tenant-wide) ----
const AUDIT_COLS: AdminColumn<AdminAuditRow>[] = [
  {
    key: "occurred_at",
    header: "When",
    sortable: true,
    render: (r) => (
      <span className="tabular-nums text-zinc-600">{new Date(r.occurredAt).toLocaleString()}</span>
    ),
  },
  {
    key: "action",
    header: "Action",
    sortable: true,
    render: (r) => <span className="font-mono text-xs">{r.action}</span>,
  },
  {
    key: "resource",
    header: "Resource",
    sortable: true,
    render: (r) => (
      <span className="text-[11px] uppercase tracking-wider text-zinc-500">
        {r.resourceKind}
      </span>
    ),
  },
  {
    key: "actor",
    header: "Actor",
    render: (r) => r.actorName ?? <span className="text-zinc-400">system</span>,
  },
  {
    key: "request_id",
    header: "Request",
    render: (r) =>
      r.requestId ? (
        <span className="font-mono text-[11px] text-zinc-500">{r.requestId.slice(0, 8)}</span>
      ) : (
        <span className="text-zinc-400">—</span>
      ),
  },
];

export function AdminAuditListView(props: {
  rows: AdminAuditRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Audit log"
        subtitle={`${props.total.toLocaleString()} audit event${props.total === 1 ? "" : "s"} across the tenant. Every admin mutation lands here.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Audit" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={AUDIT_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/audit"
          searchPlaceholder="Search action or request id…"
        />
      </AdminPageBody>
    </div>
  );
}
