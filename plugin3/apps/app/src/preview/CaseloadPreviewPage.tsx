/**
 * TEMP PREVIEW — the caseload as an ACCORDION TABLE: one-line rows with the most
 * important columns; clicking a row slides its detail down in place (full table
 * width — 50/50 on large screens, one column on small). Static sample data shaped
 * like the future `matter.list` summary. NOT wired. /preview/caseload, throwaway.
 *
 * Slide is pure CSS (grid-template-rows 0fr→1fr) — no Collapsible dep.
 */
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  PageLayout,
  PageHeader,
  Avatar,
  AvatarFallback,
  StatCard,
  type StatusTone,
} from "@keystone/ui";

type Pill = { readonly tone: StatusTone; readonly label: string };
type Change = { readonly type: string; readonly stage: Pill; readonly note: string };
type Case = {
  readonly id: string;
  readonly initials: string;
  readonly name: string;
  readonly type: "IEP" | "504";
  readonly grade: string;
  readonly cm: string;
  readonly iep: Pill;
  readonly eligibility: Pill;
  readonly due: Pill & { readonly days: number };
  readonly placement: string;
  readonly services: string;
  readonly nextAnnual: string;
  readonly nextReeval: string;
  readonly changes: readonly Change[];
  readonly alerts: readonly string[];
  readonly team: ReadonlyArray<{ readonly initials: string; readonly role: string }>;
  readonly activity: ReadonlyArray<{ readonly who: string; readonly action: string; readonly when: string }>;
};

const CASES: readonly Case[] = [
  {
    id: "1", initials: "SC", name: "Sam Carter", type: "IEP", grade: "7th", cm: "Casey Rivera",
    iep: { tone: "neutral", label: "No active IEP" }, eligibility: { tone: "neutral", label: "Pending" },
    due: { tone: "danger", label: "Eligibility overdue", days: -10 },
    placement: "—", services: "—", nextAnnual: "—", nextReeval: "60-day clock",
    changes: [{ type: "Eligibility (§300.306)", stage: { tone: "danger", label: "Determination due" }, note: "eval complete" }],
    alerts: ["Eligibility overdue 10d"],
    team: [{ initials: "CR", role: "Case mgr" }, { initials: "EV", role: "Evaluator" }, { initials: "PA", role: "Parent" }],
    activity: [{ who: "Evaluator", action: "completed the report", when: "11d" }],
  },
  {
    id: "2", initials: "AM", name: "Avery Martinez", type: "IEP", grade: "4th", cm: "Casey Rivera",
    iep: { tone: "success", label: "In force" }, eligibility: { tone: "success", label: "SLD" },
    due: { tone: "danger", label: "Annual overdue 3d", days: -3 },
    placement: "Gen-ed + resource (78%)", services: "Reading 5×45m · Speech 2×30m", nextAnnual: "2026-05-17", nextReeval: "2027-09-02",
    changes: [{ type: "Annual IEP — 2026", stage: { tone: "info", label: "Awaiting signatures" }, note: "2 of 3 signed" }],
    alerts: ["Annual review overdue 3d"],
    team: [
      { initials: "CR", role: "Case mgr" }, { initials: "PA", role: "Parent" }, { initials: "ST", role: "SpEd tchr" },
      { initials: "GT", role: "Gen-ed tchr" }, { initials: "LE", role: "LEA rep" },
    ],
    activity: [{ who: "Casey", action: "sent §300.322 notice", when: "5d" }, { who: "Parent", action: "signed — agree w/ exceptions", when: "2d" }],
  },
  {
    id: "3", initials: "RK", name: "Riley Kim", type: "IEP", grade: "9th", cm: "Avery Stone",
    iep: { tone: "success", label: "In force" }, eligibility: { tone: "success", label: "OHI" },
    due: { tone: "warning", label: "MDR due 7d", days: 7 },
    placement: "Gen-ed (90%)", services: "Counseling 1×30m", nextAnnual: "2026-11-03", nextReeval: "2026-02-15",
    changes: [{ type: "Manifestation (MDR)", stage: { tone: "warning", label: "Scheduled" }, note: "meeting 2026-06-04" }],
    alerts: ["Discipline 10-day clock"],
    team: [{ initials: "AS", role: "Case mgr" }, { initials: "AD", role: "Admin" }, { initials: "PA", role: "Parent" }],
    activity: [{ who: "Admin", action: "opened a manifestation review", when: "1d" }],
  },
  {
    id: "4", initials: "JS", name: "Jordan Smith", type: "IEP", grade: "2nd", cm: "Casey Rivera",
    iep: { tone: "neutral", label: "Draft" }, eligibility: { tone: "info", label: "Evaluating" },
    due: { tone: "warning", label: "Eval due 12d", days: 12 },
    placement: "TBD", services: "TBD", nextAnnual: "—", nextReeval: "REED in progress",
    changes: [
      { type: "Initial IEP", stage: { tone: "info", label: "In meeting" }, note: "convened" },
      { type: "Evaluation (REED)", stage: { tone: "warning", label: "Consent pending" }, note: "awaiting parent" },
    ],
    alerts: ["Consent pending"],
    team: [{ initials: "CR", role: "Case mgr" }, { initials: "EV", role: "Evaluator" }, { initials: "PA", role: "Parent" }],
    activity: [{ who: "Casey", action: "convened the ARD", when: "4h" }],
  },
  {
    id: "5", initials: "DL", name: "Dana Lee", type: "504", grade: "6th", cm: "Avery Stone",
    iep: { tone: "success", label: "In force" }, eligibility: { tone: "success", label: "OHI" },
    due: { tone: "success", label: "Amendment 20d", days: 20 },
    placement: "Gen-ed (100%)", services: "Extended time", nextAnnual: "2026-09-10", nextReeval: "n/a (504)",
    changes: [{ type: "Amendment", stage: { tone: "info", label: "Under review" }, note: "no meeting" }],
    alerts: [],
    team: [{ initials: "AS", role: "Case mgr" }, { initials: "PA", role: "Parent" }],
    activity: [{ who: "Avery", action: "proposed an amendment", when: "3d" }],
  },
  {
    id: "6", initials: "PT", name: "Pat Thompson", type: "IEP", grade: "11th", cm: "Casey Rivera",
    iep: { tone: "success", label: "In force" }, eligibility: { tone: "success", label: "Autism" },
    due: { tone: "success", label: "Annual 5mo", days: 150 },
    placement: "Gen-ed + resource (60%)", services: "Social skills 2×30m", nextAnnual: "2026-11-12", nextReeval: "2028-01-12",
    changes: [], alerts: [],
    team: [{ initials: "CR", role: "Case mgr" }, { initials: "PA", role: "Parent" }, { initials: "ST", role: "SpEd tchr" }],
    activity: [{ who: "Casey", action: "finalized the annual IEP", when: "Jan 2026" }],
  },
];

const SORTED = [...CASES].sort((a, b) => a.due.days - b.due.days);
const COLS = "grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-3";


/** Expanded detail — a real 12-col responsive grid that FILLS the full table
 *  width: tiles 4-across, then the sections half/half on large; everything
 *  stacks to one column on small. (Tailwind grid utilities = the stack's grid.) */
function DetailBody() {
  return (
    <div className="flex gap-2">
      <StatCard className="h-[100px] flex-1" label="" value="" />
      <StatCard className="h-[100px] flex-1" label="" value="" />
      <StatCard className="h-[100px] flex-1" label="" value="" />
    </div>
  );
}

function Row(props: { readonly c: Case; readonly open: boolean; readonly onToggle: () => void }) {
  const { c } = props;
  return (
    <div className="border-b last:border-b-0">
      <button
        type="button"
        onClick={props.onToggle}
        className={`${COLS} w-full px-4 py-2.5 text-left hover:bg-muted/50 ${props.open ? "bg-muted/40" : ""}`}
      >
        <ChevronDown
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${props.open ? "rotate-180" : ""}`}
        />
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar className="size-7 shrink-0">
            <AvatarFallback>{c.initials}</AvatarFallback>
          </Avatar>
          <span className="truncate text-sm font-medium text-foreground">{c.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {c.grade} · {c.type}
          </span>
        </span>
      </button>
      {/* pure-CSS slide-down */}
      <div
        className="grid transition-[grid-template-rows] duration-200 ease-out"
        style={{ gridTemplateRows: props.open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <div className="border-t border-border bg-muted/30 px-4 pb-4 pt-3">
            <DetailBody />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CaseloadPreviewPage() {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <PageLayout
      variant="wide"
      header={
        <PageHeader eyebrow="Workspace" title="Caseload" description="Students you case-manage — sorted by what's due next." />
      }
    >
      <div className="overflow-hidden rounded-md border">
        <div className={`${COLS} border-b bg-muted/40 px-4 py-2.5 text-xs font-medium text-muted-foreground`}>
          <span />
          <span>Student</span>
        </div>
        {SORTED.map((c) => (
          <Row key={c.id} c={c} open={open.has(c.id)} onToggle={() => toggle(c.id)} />
        ))}
      </div>
    </PageLayout>
  );
}
