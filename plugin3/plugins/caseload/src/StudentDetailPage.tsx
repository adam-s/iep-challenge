/**
 * Student detail — a ghost-button-bar tab nav at the top (Detail · Change ·
 * State timeline · Documents). The active tab is the `:tab` ROUTE PARAM,
 * so each tab is its own endpoint (/student/:matterId/:tab) — deep-linkable, and
 * refresh/back/forward preserve it. Tabs are links (built from the route ref);
 * each tab's panel is its name as an h2 (Change mounts the IEP conversation).
 */
import { type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { PageLayout, PageHeader, Button } from "@keystone/ui";
import { useRouteRef } from "@keystone/frontend-plugin-api";
import { MatterChange } from "@keystone/plugin-messages";
import { caseloadRoute, studentDetailRoute } from "./routes.js";
import { useCaseload } from "./useCaseload.js";
import { Breadcrumbs, HOME_CRUMB, type Crumb } from "./Breadcrumbs.js";
import { StudentSettingsPane } from "./StudentSettingsPane.js";
import { StudentTimeline } from "./StudentTimeline.js";
import { StudentDocuments } from "./StudentDocuments.js";
import { FamilyPanel } from "./FamilyPanel.js";
import { StudentInfo } from "./StudentInfo.js";

const TABS = [
  { value: "detail", label: "Detail" },
  { value: "change", label: "Change" },
  { value: "timeline", label: "State timeline" },
  { value: "docs", label: "Documents" },
  { value: "settings", label: "Settings" },
] as const;

export function StudentDetailPage(props: { readonly mergeBox?: ReactNode; readonly sidePanel?: ReactNode; readonly timelineActions?: readonly ReactNode[] }) {
  const { matterId, tab } = useParams<{ matterId: string; tab: string }>();
  const tabPath = useRouteRef(studentDetailRoute);
  const caseloadPath = useRouteRef(caseloadRoute);
  const { caseload } = useCaseload();
  // The student's name = the matter title, read from the caseload row (a cache hit
  // when arriving from the list). Falls back to a neutral label if not in view.
  const studentName = (caseload.data ?? []).find((r) => r.matterId === matterId)?.studentName ?? "Student";
  const active = TABS.find((t) => t.value === tab) ?? TABS[0];
  // The contributed stage actions (consent, evaluation) ride the Change tab's side
  // rail now — stacked, buttons-only (status/data lives on the Change timeline).
  const stageActions =
    props.timelineActions !== undefined && props.timelineActions.length > 0 ? (
      <div className="grid gap-4">
        {props.timelineActions.map((a, i) => (
          <div key={i}>{a}</div>
        ))}
      </div>
    ) : undefined;
  // Caseload › Student › <active tab>. The student links to their canonical (detail)
  // view; the active tab is the current page (plain text, no link).
  const crumbs: readonly Crumb[] = [
    HOME_CRUMB,
    { label: "Caseload", to: caseloadPath(undefined) },
    { label: studentName, to: tabPath({ matterId: matterId ?? "", tab: "detail" }) },
    { label: active.label },
  ];
  return (
    <PageLayout variant="detail" header={<PageHeader breadcrumb={<Breadcrumbs items={crumbs} />} title={studentName} />}>
      <div className="flex items-center gap-1 border-b" style={{ paddingBottom: 5 }}>
        {TABS.map((t) => (
          <Button
            key={t.value}
            asChild
            size="sm"
            variant={t.value === active.value ? "secondary" : "ghost"}
            className="hover:bg-muted hover:text-foreground"
          >
            <Link to={tabPath({ matterId: matterId ?? "", tab: t.value })}>{t.label}</Link>
          </Button>
        ))}
      </div>
      <div className="pt-4">
        {active.value === "change" && matterId ? (
          <MatterChange matterId={matterId} mergeBox={props.mergeBox} sidePanel={props.sidePanel} actions={stageActions} />
        ) : active.value === "settings" && matterId ? (
          <StudentSettingsPane matterId={matterId} />
        ) : active.value === "timeline" && matterId ? (
          <StudentTimeline matterId={matterId} />
        ) : active.value === "docs" && matterId ? (
          <StudentDocuments matterId={matterId} />
        ) : matterId ? (
          <div className="grid gap-6">
            <StudentInfo matterId={matterId} />
            <FamilyPanel matterId={matterId} />
          </div>
        ) : null}
      </div>
    </PageLayout>
  );
}
