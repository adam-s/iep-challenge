"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function ErrorBoundary({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        <div
          className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full"
          style={{ background: "rgba(196, 86, 74, 0.10)", color: "#a4423a" }}
        >
          <AlertCircle size={22} strokeWidth={1.5} />
        </div>
        <h1
          className="mt-6 font-semibold tracking-tight"
          style={{ fontSize: 28, color: "var(--shell-ink)" }}
        >
          Something went sideways.
        </h1>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          The team will see this in the logs. In the meantime, you can try
          again or head back to the front door.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={reset}
            className="rounded-md border px-4 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-md px-4 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Return home
          </Link>
        </div>
      </div>
    </div>
  );
}
