import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";

const compositions = [
  { href: "/compositions/split-view", title: "Split view", blurb: "List + detail with a persistent rail. The classic Mac mailbox shape." },
  { href: "/compositions/master-detail-drawer", title: "Master / detail drawer", blurb: "A table where a row opens a right-side drawer instead of navigating away." },
  { href: "/compositions/hub-and-spoke", title: "Hub & spoke", blurb: "A hub page with framed previews into multiple spokes — sequence of views." },
  { href: "/compositions/wizard", title: "Wizard", blurb: "Multi-step with a sidebar map and progress — the corridor with rooms numbered." },
  { href: "/compositions/focus-mode", title: "Focus mode", blurb: "Single task, no chrome — the pavilion at the end of the path." },
  { href: "/compositions/threshold-confirm", title: "Threshold confirm", blurb: "A consequential action wrapped in ceremony. The moon gate before the courtyard." },
  { href: "/compositions/revision-diff", title: "Revision diff", blurb: "Two columns: what's leaving in red, what's coming in green. The grammar of any plan amendment." },
  { href: "/compositions/time-cursor", title: "Time cursor", blurb: "A draggable cursor across a year of plan history. Forensic replay, made interactive." },
  { href: "/compositions/decision-tree", title: "Decision tree", blurb: "A flowchart that knows where you are — eligibility, manifestation, IAES, all the same shape." },
];

export default function CompositionsIndexPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Reference"
        title="Compositions"
        description="Layouts that show how rooms relate. Pick the composition that matches the journey, not the screen."
      />
      <div className="mx-auto max-w-5xl px-4 py-5 md:px-8 md:py-10">
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {compositions.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                className="block h-full rounded-lg border bg-white p-4 transition-colors hover:bg-[#fafaff]"
                style={{ borderColor: "var(--shell-hairline)" }}
              >
                <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>{c.title}</div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                  {c.blurb}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
