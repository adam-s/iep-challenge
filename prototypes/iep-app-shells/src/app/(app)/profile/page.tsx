import { PageHeader } from "@/components/shell/page-header";
import { me, audit } from "@/lib/sample-data";
import { formatRelativeDate } from "@/lib/format";

export default function ProfilePage() {
  const mine = audit.filter((a) => a.actorInitials === me.initials);
  return (
    <div>
      <PageHeader eyebrow="You" title="Your profile" />
      <div className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-10">
        <section
          className="relative overflow-hidden rounded-lg border bg-white"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            aria-hidden
            className="h-28"
            style={{
              background:
                "linear-gradient(135deg, rgba(94,106,210,0.14) 0%, rgba(58,142,96,0.10) 100%)",
              borderBottom: "1px solid var(--shell-hairline)",
            }}
          />
          <div className="px-6 pb-6">
            <div
              className="-mt-8 flex h-16 w-16 items-center justify-center rounded-xl text-xl font-medium ring-4 ring-white"
              style={{ background: "var(--shell-accent)", color: "#fff" }}
            >
              {me.initials}
            </div>
            <div className="mt-4">
              <h2 className="text-xl font-semibold tracking-tight" style={{ color: "var(--shell-ink)" }}>
                {me.name}
              </h2>
              <p className="text-sm" style={{ color: "var(--shell-muted)" }}>
                {me.role} · {me.school} · {me.email}
              </p>
            </div>
          </div>
        </section>
        <section className="mt-10">
          <h3
            className="mb-3 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Your week
          </h3>
          <ol className="space-y-2">
            {mine.slice(0, 6).map((e) => (
              <li
                key={e.id}
                className="flex items-baseline gap-3 rounded-md px-3 py-2 text-xs"
                style={{ background: "#fafafc" }}
              >
                <span
                  className="font-mono text-[10px] w-16 shrink-0"
                  style={{ color: "var(--shell-muted)" }}
                >
                  {formatRelativeDate(e.at)}
                </span>
                <span style={{ color: "var(--shell-ink)" }}>
                  <span style={{ color: "var(--shell-muted)" }}>You {e.verb}</span> {e.object}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
