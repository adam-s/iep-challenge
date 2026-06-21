/**
 * Caseload — the case manager's roster of students, sourced from the caseload
 * aggregator (the signed-in persona's matters). A clean table: Student · IEP status
 * · Annual review. The two status columns are contributor CELLS riding the DTO
 * (iep-meeting fills them), rendered as toned chips — one typography for both, so
 * the columns read evenly. The student name links to their detail page; the kebab
 * deep-links to each of their surfaces (Change · Documents · State timeline).
 */
import { EllipsisVertical } from "lucide-react";
import { Link } from "react-router-dom";
import {
  PageLayout,
  PageHeader,
  StatusPill,
  Text,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@keystone/ui";
import { useRouteRef, useIdentity } from "@keystone/frontend-plugin-api";
import type { CaseloadCell, CaseloadRow } from "@keystone/plugin-caseload-common";
import { useCaseload } from "./useCaseload.js";
import { NewStudent } from "./NewStudent.js";
import { ComplianceStrip } from "./ComplianceStrip.js";
import { studentDetailRoute } from "./routes.js";
import { Breadcrumbs, HOME_CRUMB } from "./Breadcrumbs.js";

/** The status columns, in display order. Each reads a contributor cell by key. */
const COLUMNS: readonly { readonly key: string; readonly label: string }[] = [
  { key: "consentStatus", label: "Consent" },
  { key: "evaluationStatus", label: "Evaluation" },
  { key: "iepStatus", label: "IEP status" },
  { key: "reviewDue", label: "Annual review" },
];

/** Shared column geometry — the header and every row use it, so columns line up. */
const GRID = "grid grid-cols-[1fr_8rem_9rem_11rem_9rem_2.75rem] items-center";

/** The student's surfaces, deep-linked from the kebab so the row is a jump-off point. */
const STUDENT_NAV: readonly { readonly tab: string; readonly label: string }[] = [
  { tab: "change", label: "Change" },
  { tab: "docs", label: "Documents" },
  { tab: "timeline", label: "State timeline" },
];

/** One status cell as a toned chip; an absent cell leaves the column blank. */
function CellChip({ cell }: { readonly cell: CaseloadCell | undefined }) {
  if (cell === undefined) return <span />;
  return (
    <span>
      <StatusPill tone={cell.tone}>{cell.label}</StatusPill>
    </span>
  );
}

function Row(props: {
  readonly row: CaseloadRow;
  /** Build the URL for one of this student's tabs (detail · change · docs · timeline). */
  readonly hrefFor: (tab: string) => string;
}) {
  return (
    <div className={`${GRID} border-b last:border-b-0 hover:bg-muted/50`}>
      <Link to={props.hrefFor("detail")} className="px-4 py-2.5 text-sm font-medium text-foreground hover:underline">
        {props.row.studentName}
      </Link>
      {COLUMNS.map((c) => (
        <CellChip key={c.key} cell={props.row.cells[c.key]} />
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${props.row.studentName}`}
          className="inline-flex size-8 shrink-0 items-center justify-center justify-self-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring/50 focus-visible:ring-[3px] outline-none"
        >
          <EllipsisVertical className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link to={props.hrefFor("detail")}>View student</Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {STUDENT_NAV.map((n) => (
            <DropdownMenuItem key={n.tab} asChild>
              <Link to={props.hrefFor(n.tab)}>{n.label}</Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function CaseloadPage() {
  const { caseload } = useCaseload();
  const me = useIdentity();
  const detailPath = useRouteRef(studentDetailRoute);
  const rows = caseload.data ?? [];
  // Affordance only — the server enforces matterCreatePolicy regardless.
  const canCreate = me.kind === "administrator" || me.kind === "case_manager";

  return (
    <PageLayout
      variant="wide"
      header={<PageHeader breadcrumb={<Breadcrumbs items={[HOME_CRUMB, { label: "Caseload" }]} />} title="Caseload" />}
    >
      {canCreate ? (
        <div className="mb-3 flex justify-end">
          <NewStudent />
        </div>
      ) : null}
      <ComplianceStrip />
      <div className="overflow-hidden rounded-md border">
        {caseload.isPending ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">Loading…</p>
        ) : caseload.isError ? (
          <p className="px-4 py-3 text-sm text-danger">Couldn’t load your caseload.</p>
        ) : rows.length === 0 ? (
          <div className="px-4 py-6">
            <Text tone="muted">No students on your caseload yet.</Text>
          </div>
        ) : (
          <>
            {/* Column header — same geometry as the rows. */}
            <div className={`${GRID} border-b bg-muted/30 py-2 text-micro font-medium uppercase tracking-[0.08em] text-muted-foreground`}>
              <span className="pl-4">Student</span>
              {COLUMNS.map((c) => (
                <span key={c.key}>{c.label}</span>
              ))}
              <span />
            </div>
            {rows.map((r) => (
              <Row
                key={r.matterId}
                row={r}
                hrefFor={(tab) => detailPath({ matterId: r.matterId, tab })}
              />
            ))}
          </>
        )}
      </div>
    </PageLayout>
  );
}
