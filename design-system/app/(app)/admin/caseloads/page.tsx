import {
  ArrowRight,
  Building2,
  Filter,
  GripVertical,
  Move,
  Plus,
  Search,
  UserCog,
  UsersRound,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Num } from "@/components/ui/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MeterBar } from "@/components/ui/meter-bar";
import { RecordTabs } from "@/components/ui/record-tabs";
import { caseloads, type StaffCaseload } from "@/lib/sample/caseloads";

// Saved views over the caseload list. Each is a server-rendered tab (?view=),
// so the strip stays a Server Component — no client state needed to switch.
const VIEWS = [
  { id: "all", label: "All staff", filter: () => true },
  { id: "over", label: "Over capacity", filter: (s: StaffCaseload) => s.minutesPerWeek > s.cap },
  { id: "headroom", label: "Has headroom", filter: (s: StaffCaseload) => s.cap - s.minutesPerWeek >= 200 },
] as const;

type ViewId = (typeof VIEWS)[number]["id"];

export default async function CaseloadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const view = (VIEWS.find((v) => v.id === sp.view)?.id ?? "all") as ViewId;
  const activeView = VIEWS.find((v) => v.id === view)!;
  const shown = caseloads.filter(activeView.filter);
  const overCap = caseloads.filter((s) => s.minutesPerWeek > s.cap);
  const headroom = caseloads.find((s) => s.cap - s.minutesPerWeek > 400);

  return (
    <Page>
      <PageHeader
        eyebrow="District · Caseloads"
        title="Balance the load before the year does it for you."
        description="Each staff member's weekly minutes against the cap. Drag a student to another caseload to rebalance — the math updates live."
        actions={
          <Button>
            <Plus />
            Add a staff member
          </Button>
        }
      />
      <PageBody className="space-y-4">
        <RecordTabs
          label="Views"
          tabs={VIEWS.map((v) => ({
            id: v.id,
            label: v.label,
            active: v.id === view,
            href: v.id === "all" ? "/admin/caseloads" : `/admin/caseloads?view=${v.id}`,
          }))}
        />
        {view !== "headroom" ? (
          <ReassignmentBanner overCap={overCap[0]} headroom={headroom} />
        ) : null}
        <FilterBar />
        {shown.length ? (
          <div className="space-y-4">
            {shown.map((s) => (
              <StaffCard key={s.staffId} staff={s} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={UsersRound}
            title="No one in this view"
            description={
              view === "over"
                ? "No caseload is over cap right now — nicely balanced."
                : "No caseload has room to take on more this week."
            }
          />
        )}
        {view === "all" ? <UnplacedStrip /> : null}
      </PageBody>
    </Page>
  );
}

function ReassignmentBanner({
  overCap,
  headroom,
}: {
  overCap?: StaffCaseload;
  headroom?: StaffCaseload;
}) {
  if (!overCap || !headroom) return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-overdue-border bg-status-overdue-surface p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-status-overdue-surface text-status-overdue-fg">
          <UserCog className="size-3.5" strokeWidth={1.75} />
        </span>
        <div className="text-body leading-relaxed">
          <span className="font-medium text-foreground">
            {overCap.staffName}
          </span>{" "}
          <span className="text-status-overdue-fg">
            is {overCap.minutesPerWeek - overCap.cap} min/wk over cap.
          </span>{" "}
          <span className="text-muted-foreground">
            {headroom.staffName} has{" "}
            <span className="font-mono text-foreground">
              {headroom.cap - headroom.minutesPerWeek}
            </span>{" "}
            min headroom. Consider moving one of the tier-I students.
          </span>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="border-status-overdue-border bg-card text-status-overdue-fg"
      >
        See suggested moves
        <ArrowRight />
      </Button>
    </section>
  );
}

function FilterBar() {
  return (
    <Card className="flex flex-row flex-wrap items-center gap-3 rounded-lg p-3">
      <FilterPill icon={<Building2 className="size-3.5" strokeWidth={1.75} />} label="Building" value="Lincoln" />
      <FilterPill icon={<UsersRound className="size-3.5" strokeWidth={1.75} />} label="Role" value="All" />
      <FilterPill label="Sort by" value="Closest to cap" />
      <div className="ml-auto flex items-center gap-2">
        <div className="flex min-w-56 items-center gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-body text-muted-foreground">
          <Search className="size-3.5" strokeWidth={1.75} />
          <span>Search staff, student…</span>
        </div>
        <Button variant="outline" size="sm">
          <Filter className="text-muted-foreground" strokeWidth={1.75} />
          View
        </Button>
      </div>
    </Card>
  );
}

function FilterPill({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Button variant="outline" size="sm" className="font-normal">
      {icon ? <span className="text-muted-foreground">{icon}</span> : null}
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground">{value}</span>
    </Button>
  );
}

function StaffCard({ staff }: { staff: StaffCaseload }) {
  const over = staff.minutesPerWeek > staff.cap;
  const pct = Math.min(120, Math.round((staff.minutesPerWeek / staff.cap) * 100));
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <header className="flex flex-col gap-3 border-b border-border px-6 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-label font-medium text-primary-foreground">
            {staff.initials}
          </span>
          <div>
            <div className="text-body font-medium text-foreground">
              {staff.staffName}
            </div>
            <div className="text-label text-muted-foreground">
              {staff.role} · {staff.building}
            </div>
          </div>
        </div>
        <div className="min-w-60 flex-1 md:max-w-xs">
          <div className="flex items-baseline justify-between text-label">
            <span className="text-muted-foreground">Weekly load</span>
            <Num className={over ? "text-status-overdue-fg" : "text-foreground"}>
              {staff.minutesPerWeek} / {staff.cap} min
            </Num>
          </div>
          <MeterBar value={staff.minutesPerWeek} max={staff.cap} className="mt-1.5" />
          <div
            className={
              "mt-1 text-micro " +
              (over ? "text-status-overdue-fg" : "text-muted-foreground")
            }
          >
            {over
              ? `${pct}% — over cap by ${staff.minutesPerWeek - staff.cap} min`
              : `${pct}% of cap`}
          </div>
        </div>
      </header>
      <ul className="divide-y divide-border">
        {staff.students.map((s) => (
          <li key={s.studentId} className="flex items-center gap-3 px-6 py-3">
            <GripVertical
              className="size-3.5 cursor-grab text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-body font-medium text-foreground">
                  {s.shortName}
                </span>
                <span className="text-label text-muted-foreground">
                  Grade {s.grade}
                </span>
                <Badge variant="outline" className="font-mono text-micro font-normal text-muted-foreground">
                  Tier {s.needTier}
                </Badge>
              </div>
              {s.note ? (
                <div className="mt-0.5 text-label text-muted-foreground">
                  {s.note}
                </div>
              ) : null}
            </div>
            <Num className="shrink-0 text-body text-foreground">
              {s.minutesPerWeek} min
            </Num>
            <Button variant="outline" size="sm" className="text-muted-foreground">
              <Move />
              Move
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function UnplacedStrip() {
  return (
    <Card className="mt-4 flex flex-row flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <div className="text-body font-medium text-foreground">
          Two students aren&apos;t on a caseload yet
        </div>
        <p className="mt-0.5 text-label text-muted-foreground">
          Recent referrals waiting for an assignment. Both are tier-II reading.
        </p>
      </div>
      <Button>
        Open the queue
        <ArrowRight />
      </Button>
    </Card>
  );
}
