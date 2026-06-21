import Link from "next/link";

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-10 inline-flex items-center gap-2 text-sm font-semibold tracking-tight"
          style={{ color: "var(--shell-ink)" }}
        >
          <span
            aria-hidden
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[11px]"
            style={{ background: "var(--shell-accent)", color: "#fff", letterSpacing: "0.06em" }}
          >
            ai
          </span>
          app shells
        </Link>
        <h1
          className="font-semibold tracking-tight"
          style={{ fontSize: 28, color: "var(--shell-ink)" }}
        >
          Create your district account.
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
          Two minutes. Your school admin will confirm the invite.
        </p>
        <form className="mt-8 space-y-4">
          {[
            { label: "Full name", placeholder: "Adam Rosen" },
            { label: "School email", placeholder: "adam.r@district.k12" },
            { label: "School / district", placeholder: "Lincoln Elementary" },
          ].map((f) => (
            <label key={f.label} className="block">
              <span className="mb-1 block text-xs font-medium" style={{ color: "var(--shell-ink)" }}>
                {f.label}
              </span>
              <input
                type="text"
                placeholder={f.placeholder}
                className="block w-full rounded-md border bg-white px-3 py-2 text-sm outline-none"
                style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
              />
            </label>
          ))}
          <button
            type="submit"
            className="block w-full rounded-md px-4 py-2 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Request access
          </button>
          <p className="text-xs" style={{ color: "var(--shell-muted)" }}>
            Already invited?{" "}
            <Link href="/sign-in" style={{ color: "var(--shell-accent)" }}>
              Sign in
            </Link>
            .
          </p>
        </form>
      </div>
    </div>
  );
}
