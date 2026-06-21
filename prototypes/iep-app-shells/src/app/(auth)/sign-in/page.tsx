import Link from "next/link";
import { Mail, Lock } from "lucide-react";

export default function SignInPage() {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="flex items-center justify-center p-10">
        <div className="w-full max-w-sm">
          <Link
            href="/"
            className="mb-10 inline-flex items-center gap-2 text-sm font-semibold tracking-tight"
            style={{ color: "var(--shell-ink)" }}
          >
            <span
              aria-hidden
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[11px]"
              style={{
                background: "var(--shell-accent)",
                color: "#fff",
                letterSpacing: "0.06em",
              }}
            >
              ai
            </span>
            app shells
          </Link>
          <h1
            className="font-semibold tracking-tight"
            style={{ fontSize: 28, color: "var(--shell-ink)" }}
          >
            Welcome back.
          </h1>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            Sign in to pick up where you left off — Alex's annual review is on
            Thursday and there are three drafts waiting.
          </p>
          <form className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium" style={{ color: "var(--shell-ink)" }}>
                School email
              </span>
              <div className="relative">
                <Mail
                  size={14}
                  strokeWidth={1.75}
                  className="absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--shell-muted)" }}
                />
                <input
                  type="email"
                  defaultValue="adam.r@district.k12"
                  className="block w-full rounded-md border bg-white py-2 pl-9 pr-3 text-sm outline-none"
                  style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
                />
              </div>
            </label>
            <button
              type="submit"
              className="block w-full rounded-md px-4 py-2 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              Email me a sign-in link
            </button>
            <div className="flex items-center gap-3 py-2 text-xs" style={{ color: "var(--shell-muted)" }}>
              <span className="h-px flex-1" style={{ background: "var(--shell-hairline)" }} />
              or
              <span className="h-px flex-1" style={{ background: "var(--shell-hairline)" }} />
            </div>
            <details className="rounded-md border" style={{ borderColor: "var(--shell-hairline)" }}>
              <summary
                className="cursor-pointer px-3 py-2 text-sm"
                style={{ color: "var(--shell-ink)" }}
              >
                Use a password instead
              </summary>
              <div className="space-y-3 px-3 pb-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium" style={{ color: "var(--shell-ink)" }}>
                    Password
                  </span>
                  <div className="relative">
                    <Lock
                      size={14}
                      strokeWidth={1.75}
                      className="absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: "var(--shell-muted)" }}
                    />
                    <input
                      type="password"
                      className="block w-full rounded-md border bg-white py-2 pl-9 pr-3 text-sm outline-none"
                      style={{ borderColor: "var(--shell-hairline)" }}
                    />
                  </div>
                </label>
                <button
                  className="block w-full rounded-md border px-4 py-2 text-sm font-medium"
                  style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
                >
                  Sign in
                </button>
              </div>
            </details>
            <button
              className="block w-full rounded-md border px-4 py-2 text-sm"
              style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
            >
              Continue with district SSO
            </button>
          </form>
          <p className="mt-8 text-xs" style={{ color: "var(--shell-muted)" }}>
            Trouble signing in?{" "}
            <a href="#" style={{ color: "var(--shell-accent)" }}>
              Ask your district admin
            </a>
            .
          </p>
        </div>
      </div>
      <aside
        className="hidden lg:flex flex-col justify-end p-12"
        style={{
          background:
            "radial-gradient(circle at 30% 20%, rgba(94,106,210,0.18) 0%, transparent 60%), radial-gradient(circle at 80% 80%, rgba(58,142,96,0.14) 0%, transparent 50%), #fafafc",
        }}
      >
        <blockquote
          className="max-w-md text-lg font-medium leading-relaxed tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          &ldquo;The work is the same; the room is calmer. A whole afternoon of
          drafting feels like an afternoon, not a fire drill.&rdquo;
        </blockquote>
        <div className="mt-4 text-sm" style={{ color: "var(--shell-muted)" }}>
          Sarah Choi · special-ed teacher, Lincoln Elementary
        </div>
      </aside>
    </div>
  );
}
