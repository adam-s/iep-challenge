import Link from "next/link";
import { ShieldOff } from "lucide-react";

export default function AccessDeniedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        <div
          className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full"
          style={{ background: "rgba(196, 86, 74, 0.10)", color: "#a4423a" }}
        >
          <ShieldOff size={22} strokeWidth={1.5} />
        </div>
        <h1
          className="mt-6 font-semibold tracking-tight"
          style={{ fontSize: 28, color: "var(--shell-ink)" }}
        >
          Not your room — not yet.
        </h1>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          You can't see this because you're not on this student's team.
          Access opens when one of these relationships is on file:
        </p>
        <ul
          className="mx-auto mt-3 grid max-w-xs grid-cols-2 gap-x-4 gap-y-1 text-left text-xs"
          style={{ color: "var(--shell-ink)" }}
        >
          <li>· Case manager</li>
          <li>· Service provider</li>
          <li>· Evaluator</li>
          <li>· Family member</li>
          <li>· Administrator</li>
          <li>· General-ed teacher</li>
        </ul>
        <p className="mt-3 text-xs" style={{ color: "var(--shell-muted)" }}>
          If you should be on the team and aren't, your district coordinator
          can add you.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <Link
            href="/"
            className="rounded-md border px-4 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            Back to your work
          </Link>
          <button
            className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Request access
          </button>
        </div>
      </div>
    </div>
  );
}
