// Family-perspective shell — calmer than the teacher shell, no jargon
// in chrome, no caseload language. The composition is the corridor
// before the courtyard: a single horizontal nav at the top, a generous
// canvas, a softer help footer.

import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, ChevronDown, LifeBuoy, Menu, ScrollText } from "lucide-react";

const familyNav: { href: string; label: string }[] = [
  { href: "/family", label: "Home" },
  { href: "/family/consents", label: "Permissions" },
  { href: "/family/meeting-prep", label: "Meetings" },
  { href: "/family/messages", label: "Messages" },
];

export function FamilyShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col" style={{ background: "#fcfaf7" }}>
      <FamilyTopbar />
      <main className="flex-1">{children}</main>
      <FamilyFooter />
    </div>
  );
}

function FamilyTopbar() {
  return (
    <header
      className="flex h-14 items-center justify-between gap-3 border-b px-4 md:px-8"
      style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <button
          className="flex h-9 w-9 items-center justify-center rounded-md md:hidden"
          style={{ background: "#f4f4f7", color: "var(--shell-ink)" }}
          aria-label="Menu"
        >
          <Menu size={16} strokeWidth={1.75} />
        </button>
        <Link
          href="/family"
          className="flex items-center gap-2"
          style={{ color: "var(--shell-ink)" }}
        >
          <span
            aria-hidden
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px]"
            style={{ background: "var(--shell-accent)", color: "#fff", letterSpacing: "0.06em" }}
          >
            ai
          </span>
          <span className="text-sm font-medium tracking-tight">Lincoln family portal</span>
        </Link>
        <nav className="hidden md:flex md:items-center md:gap-1 md:pl-4">
          {familyNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-[#f4f4f7]"
              style={{ color: "var(--shell-ink)" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          className="flex h-9 w-9 items-center justify-center rounded-md"
          style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
          aria-label="Notifications"
        >
          <Bell size={15} strokeWidth={1.75} />
        </button>
        <button
          className="flex items-center gap-1.5 rounded-md border bg-white px-2 py-1 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          <span
            className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-medium text-white"
            style={{ background: "#3a8e60" }}
          >
            ER
          </span>
          <span className="hidden sm:inline">Elena</span>
          <ChevronDown size={11} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
        </button>
      </div>
    </header>
  );
}

function FamilyFooter() {
  return (
    <footer
      className="border-t"
      style={{ borderColor: "var(--shell-hairline)", background: "#ffffff" }}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-5 text-sm md:flex-row md:items-center md:justify-between md:px-8 md:py-6">
        <div className="flex items-start gap-3" style={{ color: "var(--shell-ink)" }}>
          <LifeBuoy
            size={16}
            strokeWidth={1.75}
            className="mt-0.5"
            style={{ color: "var(--shell-accent)" }}
          />
          <div>
            <div className="font-medium">Questions? You can always ask.</div>
            <p className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
              The case manager replies within one school day. Translator help is available.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <ScrollText size={12} strokeWidth={1.75} />
            Your rights, in plain language
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            Ask the team
          </button>
        </div>
      </div>
    </footer>
  );
}
