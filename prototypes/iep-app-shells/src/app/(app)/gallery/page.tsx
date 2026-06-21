import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";

const sections = [
  { href: "/gallery/typography", label: "Typography", hint: "Hero · display · page · section · body · caption · mono" },
  { href: "/gallery/buttons", label: "Buttons", hint: "Solid · soft · outline · ghost × four sizes" },
  { href: "/gallery/inputs", label: "Inputs", hint: "Text · select · checkbox · radio · switch · OTP · file" },
  { href: "/gallery/cards", label: "Cards", hint: "KPI · stat-with-delta · sparkline · action · disclosure" },
  { href: "/gallery/lists", label: "Lists", hint: "Avatar row · status row · two-line · three-line · action" },
  { href: "/gallery/tables", label: "Tables", hint: "Sortable · filterable · bulk actions · dense vs comfortable" },
  { href: "/gallery/empty-states", label: "Empty states", hint: "Cold start · filtered-to-zero · denied · error · success" },
  { href: "/gallery/feedback", label: "Feedback", hint: "Toasts · callouts · banners · skeletons · progress" },
  { href: "/gallery/overlays", label: "Overlays", hint: "Modal · drawer · sheet · popover · tooltip · ⌘K" },
  { href: "/gallery/charts", label: "Charts", hint: "Sparkline · line · area · bar · donut · gauge · heatmap" },
  { href: "/gallery/badges", label: "Badges", hint: "Status · urgency · role · count · deadline" },
  { href: "/gallery/navigation", label: "Navigation", hint: "Tabs · breadcrumbs · pagination · stepper · pill nav" },
  { href: "/gallery/timeline", label: "Timeline", hint: "Activity feed · audit · event log · version history" },
  { href: "/gallery/avatars", label: "Avatars", hint: "Single · group · with status · with role · fallback" },
];

export default function GalleryIndexPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Reference"
        title="Element gallery"
        description="Every primitive in every variant we plan to use. Walk through to spot drift before it lands in a real surface."
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-10">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                className="block rounded-md border bg-white p-3 transition-colors hover:bg-[#fafaff]"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                  {s.label}
                </div>
                <div className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                  {s.hint}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
