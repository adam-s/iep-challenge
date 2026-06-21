import Link from "next/link";

export default function FocusMode() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] px-6 py-10" style={{ background: "#f9f9fb" }}>
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between text-xs" style={{ color: "var(--shell-muted)" }}>
          <Link href="/compositions" style={{ color: "var(--shell-muted)" }}>
            ← exit focus
          </Link>
          <span className="font-mono">Recording · 24:18</span>
        </div>
        <div
          className="mt-12 rounded-2xl bg-white p-10 shadow-sm"
          style={{ border: "1px solid var(--shell-hairline)" }}
        >
          <div
            className="text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-accent)" }}
          >
            Meeting · annual review
          </div>
          <h1
            className="mt-2 font-semibold tracking-tight"
            style={{ fontSize: 32, color: "var(--shell-ink)" }}
          >
            Alex R. · Thursday May 14
          </h1>
          <p className="mt-4 max-w-prose text-base leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            One screen, no chrome. The point of this room is the conversation;
            we hold the work as a single column and let the typewriter cursor
            do the rest.
          </p>
          <textarea
            rows={14}
            defaultValue={
              "— Sarah opens with the running record. Level N → P.\n— Lena: comprehension caught up. Suggests fluency goal target up a level.\n— Marcus cosigns: Alex volunteering to read aloud in gen-ed.\n\nDECISIONS\n  • Fluency goal moves to grade-4 norms by end of year.\n  • Service minutes unchanged.\n  • Schedule mid-year check.\n"
            }
            className="mt-8 block w-full resize-none rounded-md border bg-white p-4 font-mono text-sm leading-relaxed outline-none"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          />
          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              className="rounded-md border px-3 py-1.5 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              Pause
            </button>
            <button
              className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              Save & exit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
