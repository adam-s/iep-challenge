import {
  Circle,
  Hand,
  Image,
  MousePointer2,
  Pen,
  Spline,
  Square,
  StickyNote,
  Type,
  type LucideIcon,
} from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";

// Whiteboard view — a dotted infinite-canvas demo with a floating tool rail. The
// dot grid is a CSS radial-gradient over the border token (no raw color); the
// tools are non-functional (a motif demo). Server Component.
const TOOLS: { icon: LucideIcon; label: string; active?: boolean }[] = [
  { icon: MousePointer2, label: "Select", active: true },
  { icon: Hand, label: "Pan" },
  { icon: StickyNote, label: "Sticky note" },
  { icon: Square, label: "Rectangle" },
  { icon: Circle, label: "Ellipse" },
  { icon: Spline, label: "Connector" },
  { icon: Pen, label: "Draw" },
  { icon: Type, label: "Text" },
  { icon: Image, label: "Image" },
];

export default function WhiteboardView() {
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Whiteboard"
        title="Whiteboard"
        description="A dotted canvas with a floating tool rail. Drawing is mocked — this is a layout demo."
      />
      <PageBody>
        <div
          className="relative h-[34rem] w-full overflow-hidden rounded-xl border border-border bg-card"
          style={{
            backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          {/* canvas content */}
          <div className="absolute left-10 top-10 w-56 rotate-[-1.5deg] rounded-md border border-surface-accent-border bg-surface-accent p-3 shadow-sm">
            <Heading variant="card" as="h3" className="text-primary">Launch plan</Heading>
            <p className="mt-1 text-label leading-relaxed text-foreground">
              Pricing → review → demo day. Block Thursday morning for deep work.
            </p>
          </div>
          <div className="absolute left-72 top-44 flex h-24 w-44 items-center justify-center rounded-lg border-2 border-dashed border-border text-label text-muted-foreground">
            Drop a frame here
          </div>
          <div className="absolute right-16 top-24 w-48 rounded-md border border-border bg-card p-3 shadow-sm">
            <span className="text-label font-medium text-foreground">Open questions</span>
            <ul className="mt-1.5 space-y-1 text-label text-muted-foreground">
              <li>· Who owns the launch email?</li>
              <li>· Pricing page — final sign-off?</li>
            </ul>
          </div>

          {/* floating tool rail */}
          <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-border bg-card p-1.5 shadow-md">
            {TOOLS.map((t) => (
              <Button
                key={t.label}
                variant={t.active ? "default" : "ghost"}
                size="icon-sm"
                aria-label={t.label}
                aria-pressed={t.active}
              >
                <t.icon strokeWidth={1.75} />
              </Button>
            ))}
          </div>
        </div>
      </PageBody>
    </Page>
  );
}
