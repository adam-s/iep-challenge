import { CalendarDays, LayoutGrid, Rows3 } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { ViewTabs } from "@/components/ui/view-tabs";
import { RecordTabs } from "@/components/ui/record-tabs";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Specimen } from "../gallery-kit";

export default function NavigationPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Navigation"
        description="Moving between views of the same record, and locating where you are. These read quietly — navigation is chrome, never the accent."
      />
      <PageBody>
        <Specimen
          title="Record tabs"
          note="The browser-style folder-tab strip — the bar of OPEN things across the top. Saved views on a list (with a “New view” CTA), or open records on a workspace (each closable with an ✕). The active tab is raised to the card surface and connects to the content below; inactive tabs recede into the soft bar. Distinct from View tabs (the underline secondary strip)."
          api="<RecordTabs label tabs newLabel? />"
        >
          <div className="space-y-8">
            <div>
              <RecordTabs
                label="Views"
                newLabel="New view"
                tabs={[
                  { id: "all", label: "All people", active: true, href: "#all" },
                  { id: "fav", label: "Favorites", active: false, href: "#fav" },
                  { id: "recent", label: "Recently viewed", active: false, href: "#recent" },
                ]}
              />
              <div className="rounded-b-lg border border-t-0 border-border bg-card px-4 py-4 text-body text-muted-foreground">
                The active view’s content sits here — connected to its raised tab above.
              </div>
              <p className="mt-3 text-label text-muted-foreground">Saved views · link tabs + a “New view” CTA.</p>
            </div>

            <div>
              <RecordTabs
                label="Open"
                tabs={[
                  { id: "alex", label: "Alex Rivera", active: true, href: "#alex", closable: true },
                  { id: "noah", label: "Noah Carter", active: false, href: "#noah", closable: true },
                  { id: "maria", label: "Maria Santos", active: false, href: "#maria", closable: true },
                ]}
              />
              <div className="rounded-b-lg border border-t-0 border-border bg-card px-4 py-4 text-body text-muted-foreground">
                Alex Rivera’s record — the open tab connects to the workspace below.
              </div>
              <p className="mt-3 text-label text-muted-foreground">Open records · inactive tabs carry a close ✕.</p>
            </div>
          </div>
        </Specimen>

        <Specimen
          title="View tabs"
          note="A secondary tab strip for switching views of one record (Overview / Contact / …). Each tab is a link (server-rendered active via a query param) or a button. The active tab carries the 2px accent underline; the strip scrolls horizontally on narrow screens. Use this — don't hand-roll an underline nav."
          api="<ViewTabs tabs activeId />"
        >
          <div className="space-y-8">
            <div>
              <ViewTabs
                activeId="overview"
                tabs={[
                  { id: "overview", label: "Overview", href: "#overview" },
                  { id: "contact", label: "Contact", href: "#contact" },
                  { id: "documents", label: "Documents", href: "#documents" },
                  { id: "messages", label: "Messages", href: "#messages" },
                ]}
              />
              <p className="mt-3 text-label text-muted-foreground">Link tabs · active “Overview”.</p>
            </div>

            <div>
              <ViewTabs
                activeId="activity"
                tabs={[
                  { id: "activity", label: "Activity", count: 24, href: "#activity" },
                  { id: "files", label: "Files", count: 6, href: "#files" },
                  { id: "people", label: "People", count: 4, href: "#people" },
                  { id: "archived", label: "Archived", count: 0, href: "#archived" },
                ]}
              />
              <p className="mt-3 text-label text-muted-foreground">With count pills · a quiet count in every state; active only deepens the ink.</p>
            </div>
          </div>
        </Specimen>

        <Specimen
          title="Segmented control"
          note="A mutually-exclusive mode/scope toggle over the SAME content — Day / Week / Month on a calendar, List / Board on a queue. The mental model is a radio group, not navigation: every option re-lenses the same data. The active segment lifts onto the card surface (the same depth as a raised Record tab). Reach for View tabs instead when the panels hold DIFFERENT content."
          api="<SegmentedControl segments activeId iconOnly? />"
        >
          <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
            <div className="space-y-3">
              <SegmentedControl
                aria-label="Calendar scale"
                activeId="week"
                segments={[
                  { id: "day", label: "Day", href: "#seg-day" },
                  { id: "week", label: "Week", href: "#seg-week" },
                  { id: "month", label: "Month", href: "#seg-month" },
                ]}
              />
              <p className="text-label text-muted-foreground">Text · active “Week”.</p>
            </div>

            <div className="space-y-3">
              <SegmentedControl
                iconOnly
                aria-label="Layout"
                activeId="board"
                segments={[
                  { id: "list", label: "List", icon: Rows3, href: "#seg-list" },
                  { id: "board", label: "Board", icon: LayoutGrid, href: "#seg-board" },
                  { id: "calendar", label: "Calendar", icon: CalendarDays, href: "#seg-calendar" },
                ]}
              />
              <p className="text-label text-muted-foreground">Icon-only · the label still names each segment.</p>
            </div>
          </div>
        </Specimen>

        <Specimen
          title="Breadcrumb"
          note="The path back up. The current page is plain text (not a link); ancestors are links. Keep it short — two or three levels, not the whole tree."
          api="<Breadcrumb>"
        >
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#">Caseload</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#">Alex Rivera</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Plan</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </Specimen>
      </PageBody>
    </Page>
  );
}
