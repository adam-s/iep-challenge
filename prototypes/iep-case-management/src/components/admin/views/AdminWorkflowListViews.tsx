import { AdminPageHeader } from "../AdminPageHeader";
import { AdminPageBody } from "../AdminPageBody";
import { AdminDataTable, type AdminColumn, type AdminTableState } from "../AdminDataTable";
import type {
  AdminDisciplineRow,
  AdminEvaluationRow,
  AdminMeetingRow,
  AdminPwnRow,
} from "@/db/queries/admin-tables/workflow";

// Plain-text student name. The row itself is wrapped in a Link by
// AdminDataTable (via rowHref) — putting another <Link> inside the cell
// produces nested <a> tags which React 19 rejects with a hydration error.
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

const EVAL_COLS: AdminColumn<AdminEvaluationRow>[] = [
  { key: "student", header: "Student", render: studentLink },
  { key: "type", header: "Type", render: (r) => pill(r.evaluationType, "indigo") },
  { key: "state", header: "State", sortable: true, render: (r) => pill(r.state) },
  { key: "consent_received", header: "Consent", render: (r) => date(r.consentReceivedAt) },
  { key: "report_due", header: "Report due", sortable: true, render: (r) => date(r.reportDueAt) },
  { key: "report_finalized", header: "Finalized", render: (r) => date(r.reportFinalizedAt) },
  {
    key: "eligibility",
    header: "Outcome",
    render: (r) => r.eligibilityOutcome ?? <span className="text-zinc-400">—</span>,
  },
];

export function AdminEvaluationsListView(props: {
  rows: AdminEvaluationRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Evaluations"
        subtitle={`${props.total.toLocaleString()} evaluation${props.total === 1 ? "" : "s"} across all students. State = FIIE 45-school-day clock if consent received.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Evaluations" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={EVAL_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/evaluations"
          rowHref={(r) => `/ops/students/${r.studentId}`}
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}

const MEETING_COLS: AdminColumn<AdminMeetingRow>[] = [
  { key: "student", header: "Student", render: studentLink },
  { key: "subtype", header: "Subtype", sortable: true, render: (r) => pill(r.subtype, "indigo") },
  { key: "type", header: "Type", render: (r) => r.meetingType },
  { key: "scheduled_at", header: "Scheduled", sortable: true, render: (r) => date(r.scheduledAt) },
  { key: "held_at", header: "Held", render: (r) => date(r.heldAt) },
  {
    key: "recess",
    header: "Recess",
    render: (r) =>
      r.recessStartedAt
        ? pill(
            r.recessEndsAt
              ? `${new Date(r.recessStartedAt).toLocaleDateString()} → ${new Date(r.recessEndsAt).toLocaleDateString()}`
              : "in recess",
            "amber",
          )
        : <span className="text-zinc-400">—</span>,
  },
];

export function AdminArdsListView(props: {
  rows: AdminMeetingRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="ARDs"
        subtitle={`${props.total.toLocaleString()} meeting${props.total === 1 ? "" : "s"} on file. The 10-school-day Texas recess window surfaces in the Recess column.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "ARDs" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={MEETING_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/ards"
          rowHref={(r) => `/ops/students/${r.studentId}`}
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}

const PWN_COLS: AdminColumn<AdminPwnRow>[] = [
  { key: "student", header: "Student", render: studentLink },
  { key: "trigger_event", header: "Trigger", sortable: true, render: (r) => pill(r.triggerEvent, "indigo") },
  { key: "trigger_scope", header: "Scope", render: (r) => r.triggerScope },
  {
    key: "status",
    header: "Status",
    sortable: true,
    render: (r) =>
      pill(
        r.status,
        r.status === "delivered" ? "emerald" : r.status === "acknowledged" ? "emerald" : "amber",
      ),
  },
  { key: "delivered", header: "Delivered", render: (r) => date(r.deliveredAt) },
  { key: "acknowledged", header: "Acknowledged", render: (r) => date(r.acknowledgedAt) },
  {
    key: "language",
    header: "Lang",
    render: (r) => (
      <span className="font-mono text-[11px] uppercase">{r.parentLanguage}</span>
    ),
  },
];

export function AdminPwnsListView(props: {
  rows: AdminPwnRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Prior Written Notices"
        subtitle={`${props.total.toLocaleString()} PWN${props.total === 1 ? "" : "s"}. §300.503 requires all 7 fields before delivery — drafted rows are gaps.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "PWNs" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={PWN_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/pwns"
          rowHref={(r) => `/pwn/${r.id}`}
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}

const DISC_COLS: AdminColumn<AdminDisciplineRow>[] = [
  { key: "student", header: "Student", render: studentLink },
  {
    key: "incident_date",
    header: "Date",
    sortable: true,
    render: (r) => date(r.incidentDate),
  },
  { key: "school_year", header: "Year", render: (r) => r.schoolYear },
  {
    key: "duration",
    header: "Days",
    sortable: true,
    align: "right",
    render: (r) => (
      <span className="tabular-nums">{r.durationSchoolDays.toLocaleString()}</span>
    ),
  },
  { key: "reason", header: "Reason", render: (r) => pill(r.reason) },
  { key: "placement_state", header: "Placement", render: (r) => pill(r.placementState, "amber") },
  {
    key: "day11",
    header: "Day-11 services",
    render: (r) =>
      r.servicesProvidedFromDay11
        ? pill("yes", "emerald")
        : pill("no", "rose"),
  },
];

export function AdminDisciplineListView(props: {
  rows: AdminDisciplineRow[];
  total: number;
  pageSize: number;
  state: AdminTableState;
}) {
  return (
    <div className="flex flex-col">
      <AdminPageHeader
        title="Discipline"
        subtitle={`${props.total.toLocaleString()} incident${props.total === 1 ? "" : "s"}. Day-11 services column flags §300.530(d) gaps once cumulative removal exceeds 10 days.`}
        crumbs={[{ label: "Ops", href: "/ops" }, { label: "Discipline" }]}
      />
      <AdminPageBody>
        <AdminDataTable
          columns={DISC_COLS}
          rows={props.rows}
          total={props.total}
          pageSize={props.pageSize}
          state={props.state}
          baseHref="/ops/discipline"
          rowHref={(r) => `/ops/students/${r.studentId}`}
          searchPlaceholder="Search by student legal name…"
        />
      </AdminPageBody>
    </div>
  );
}
