import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";

const spokes = [
  {
    title: "Plan",
    href: "/students/alex-r",
    preview: "Annual review on Thursday · two open drafts.",
    accent: "Goals, services, accommodations.",
  },
  {
    title: "Evaluations",
    href: "/dashboards/analytics",
    preview: "5 this month · two pending family signature.",
    accent: "Initial, re-evaluation, supplemental.",
  },
  {
    title: "Family",
    href: "/families/rivera",
    preview: "Rivera · last reply yesterday · consent on file.",
    accent: "Contacts, log, preferences.",
  },
  {
    title: "Compliance",
    href: "/dashboards/ops",
    preview: "97% · three flagged items to sign off by month-end.",
    accent: "Year-end audit, signatures, notices.",
  },
];

export default function HubAndSpoke() {
  return (
    <div>
      <PageHeader
        eyebrow="Composition · Hub & spoke"
        title="One hub. Framed views into four spokes."
        description="The hub gives you the shape of the day. Each spoke is a different room you can walk into."
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-10">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {spokes.map((s, i) => (
            <Link
              key={s.title}
              href={s.href}
              className="group block rounded-lg border bg-white p-6 transition-colors hover:bg-[#fafaff]"
              style={{ borderColor: "var(--shell-hairline)", minHeight: i % 2 === 0 ? 200 : 168 }}
            >
              <div className="flex items-start justify-between">
                <h3 className="text-base font-semibold tracking-tight" style={{ color: "var(--shell-ink)" }}>
                  {s.title}
                </h3>
                <ArrowRight
                  size={14}
                  strokeWidth={1.75}
                  className="transition-transform group-hover:translate-x-0.5"
                  style={{ color: "var(--shell-accent)" }}
                />
              </div>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--shell-ink)" }}>
                {s.preview}
              </p>
              <p className="mt-3 text-xs" style={{ color: "var(--shell-muted)" }}>
                {s.accent}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
