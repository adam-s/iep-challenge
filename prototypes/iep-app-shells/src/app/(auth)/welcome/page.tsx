import Link from "next/link";
import { ArrowRight, ClipboardList, Inbox, Users } from "lucide-react";

const steps = [
  {
    Icon: Users,
    title: "Bring your caseload in",
    description: "Pull your roster from the district directory or upload a CSV. Tag who's yours, who's a co-teach.",
    cta: "Import roster",
  },
  {
    Icon: ClipboardList,
    title: "Pick up your in-flight work",
    description: "Open drafts, pending notices, and overdue items will land in your inbox. Nothing's lost in the move.",
    cta: "See inbox",
  },
  {
    Icon: Inbox,
    title: "Tell us how families reach you",
    description: "Email, phone, or translator-mediated — set defaults once, override per family when it matters.",
    cta: "Set preferences",
  },
];

export default function WelcomePage() {
  return (
    <div className="min-h-screen px-8 py-16">
      <div className="mx-auto max-w-3xl">
        <div
          className="text-[10px] font-medium uppercase tracking-[0.16em]"
          style={{ color: "var(--shell-accent)" }}
        >
          Welcome
        </div>
        <h1
          className="mt-2 font-semibold tracking-tight"
          style={{ fontSize: 36, color: "var(--shell-ink)" }}
        >
          Three steps. Then the work.
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          A short setup so the app knows your caseload, the work you already
          have in progress, and how to reach the families you serve. You can
          skip anything and come back to it.
        </p>
        <ol className="mt-10 space-y-3">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className="rounded-lg border bg-white p-5 transition-colors hover:bg-[#fafaff]"
              style={{ borderColor: "var(--shell-hairline)" }}
            >
              <div className="flex items-start gap-5">
                <div
                  className="font-mono text-xs"
                  style={{ color: "var(--shell-muted)", paddingTop: 4 }}
                >
                  0{i + 1}
                </div>
                <div
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md"
                  style={{ background: "rgba(94,106,210,0.10)", color: "var(--shell-accent)" }}
                >
                  <s.Icon size={18} strokeWidth={1.75} />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-medium" style={{ color: "var(--shell-ink)" }}>
                    {s.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                    {s.description}
                  </p>
                </div>
                <button
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium"
                  style={{ background: "rgba(94,106,210,0.10)", color: "var(--shell-accent)" }}
                >
                  {s.cta}
                  <ArrowRight size={12} strokeWidth={2} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        <Link
          href="/"
          className="mt-8 inline-block text-sm"
          style={{ color: "var(--shell-muted)" }}
        >
          I'll set this up later — take me to the dashboard →
        </Link>
      </div>
    </div>
  );
}
