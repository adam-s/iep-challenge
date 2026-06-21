import Link from "next/link";
import { CompassIcon } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        <div
          className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full"
          style={{ background: "rgba(94,106,210,0.10)", color: "var(--shell-accent)" }}
        >
          <CompassIcon size={22} strokeWidth={1.5} />
        </div>
        <h1
          className="mt-6 font-semibold tracking-tight"
          style={{ fontSize: 28, color: "var(--shell-ink)" }}
        >
          Past the moon gate.
        </h1>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          There's no room at this address. Either the page moved or the path
          was a typo. Either way, we'll get you back to a place you recognize.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-md px-4 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Return home
        </Link>
      </div>
    </div>
  );
}
