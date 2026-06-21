import { Page, PageBody, PageHeader } from "@/components/page";
import { SectionLabel } from "@/components/ui/section";
import { CatalogCard } from "./gallery-kit";

// The gallery is the catalog — the browsable record of the closed system. A
// builder picks a documented variant here instead of inventing a style. Three
// layers, after Carbon/Fluent: Foundations (tokens) · Components (closed
// variants) · Patterns (compositions of components into a workflow).
const FOUNDATIONS = [
  { href: "/gallery/foundations", title: "Color & surfaces", count: "Semantic · status · surface tokens", body: "The only color knobs. Semantic roles, the four-tone status scale, and the canonical accent/sunk surfaces." },
  { href: "/gallery/typography", title: "Typography", count: "5 sizes", body: "One base size for body and controls. Every font-size on a surface is one of five scale tokens." },
  { href: "/gallery/layout", title: "Layout & spacing", count: "Page · Columns · Panes", body: "Pages are always full-width. Structure comes from column presets and full-height pane surfaces, never centering." },
];

const COMPONENTS = [
  { href: "/gallery/buttons", title: "Buttons", count: "6 variants · 4 sizes", body: "One accent. Variant carries intent, size carries density." },
  { href: "/gallery/badges", title: "Badges", count: "variants + 4 tones", body: "Neutral variants plus the closed status-tone set — the one way to show a status chip." },
  { href: "/gallery/cards", title: "Cards & callouts", count: "Card · StatCard · Callout", body: "The surface primitive, its tones, the KPI tile, and the reminder/note panel." },
  { href: "/gallery/inputs", title: "Inputs & forms", count: "10 controls", body: "Text, select, checkbox, radio, switch, progress — wrapped by the Field label primitive." },
  { href: "/gallery/data-display", title: "Data display", count: "Table · Row · Timeline · meters", body: "Tables, list rows, the activity timeline, meter/sparkline, deadline pills, the state ribbon, avatars." },
  { href: "/gallery/navigation", title: "Navigation", count: "RecordTabs · ViewTabs · Breadcrumb", body: "Browser-style record/view tabs, the underline secondary strip, and the breadcrumb — moving between views and locating where you are." },
  { href: "/gallery/feedback", title: "Feedback & status", count: "Alert · EmptyState · Skeleton", body: "Honest empty states, alerts, loading skeletons, tooltips." },
  { href: "/gallery/overlays", title: "Overlays & disclosure", count: "Dialog · Popover · Sheet · …", body: "Modals, popovers, sheets, menus, command palette, accordion, tabs, collapsible." },
];

export default function GalleryPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Reference"
        title="Catalog"
        description="Every primitive in every variant, driven entirely by tokens. This is the source of truth — pick a documented variant instead of hand-rolling a style."
      />
      <PageBody>
        <Group label="Foundations" items={FOUNDATIONS} />
        <Group label="Components" items={COMPONENTS} />
        <Group
          label="Patterns"
          items={[
            { href: "/compositions", title: "Compositions", count: "9 patterns", body: "Reusable layout/navigation patterns — split view, wizard, master-detail drawer, decision tree, and more — each wired to a real IEP example." },
          ]}
        />
      </PageBody>
    </Page>
  );
}

function Group({
  label,
  items,
}: {
  label: string;
  items: { href: string; title: string; count: string; body: string }[];
}) {
  return (
    <section>
      <SectionLabel className="mb-3 border-b border-border pb-2">{label}</SectionLabel>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => (
          <CatalogCard key={it.href} href={it.href} title={it.title} count={it.count}>
            {it.body}
          </CatalogCard>
        ))}
      </div>
    </section>
  );
}
