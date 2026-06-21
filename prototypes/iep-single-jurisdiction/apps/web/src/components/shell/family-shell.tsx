import type { ActingPersona } from "@iep/domain/rights";
import { Bell, ChevronDown, LifeBuoy, Menu, ScrollText } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { switchPersona } from "../../app/actions";

// Family-perspective shell — calmer than the staff shell, no jargon in
// chrome, no caseload language. A single horizontal nav at the top, a
// generous canvas, a help-anchored footer.

export interface FamilyNavItem {
  href: string;
  label: string;
}

interface FamilyShellProps {
  persona: ActingPersona;
  nav: FamilyNavItem[];
  children: ReactNode;
  // Hide the footer's "Ask the team" CTA when the page itself is the
  // place to write to the team (the messages thread detail). Two
  // identical-verb accent buttons stacking within 60-80px reads as a
  // duplicate; the page's own composer is the canonical send-button.
  hideAskCta?: boolean;
}

export function FamilyShell({
  persona,
  nav,
  children,
  hideAskCta = false,
}: FamilyShellProps) {
  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ background: "#fcfaf7" }}
    >
      <FamilyTopbar persona={persona} nav={nav} />
      <main className="flex-1">{children}</main>
      <FamilyFooter hideAskCta={hideAskCta} />
    </div>
  );
}

function FamilyTopbar({
  persona,
  nav,
}: {
  persona: ActingPersona;
  nav: FamilyNavItem[];
}) {
  return (
    <header
      className="flex h-14 items-center justify-between gap-3 border-b px-4 md:px-8"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "#ffffff",
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-md md:hidden"
          style={{ background: "#f4f4f7", color: "var(--shell-ink)" }}
          aria-label="Menu"
        >
          <Menu size={16} strokeWidth={1.75} />
        </button>
        <Link
          href="/parent"
          className="flex items-center gap-2"
          style={{ color: "var(--shell-ink)" }}
        >
          <span
            aria-hidden
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px]"
            style={{
              background: "var(--shell-accent)",
              color: "#fff",
              letterSpacing: "0.06em",
            }}
          >
            ai
          </span>
          <span className="text-sm font-medium tracking-tight">
            Family portal
          </span>
        </Link>
        <nav className="hidden md:flex md:items-center md:gap-1 md:pl-4">
          {nav.map((item) => (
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
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-md"
          style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
          aria-label="Notifications"
        >
          <Bell size={15} strokeWidth={1.75} />
        </button>
        <form action={switchPersona}>
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-md border bg-white px-2 py-1 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
            title="Switch persona"
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-medium text-white"
              style={{ background: "#3a8e60" }}
            >
              {familyInitials(persona)}
            </span>
            <span className="hidden sm:inline">{firstName(persona)}</span>
            <ChevronDown
              size={11}
              strokeWidth={1.75}
              style={{ color: "var(--shell-muted)" }}
            />
          </button>
        </form>
      </div>
    </header>
  );
}

function FamilyFooter({ hideAskCta }: { hideAskCta: boolean }) {
  return (
    <footer
      className="border-t"
      style={{
        borderColor: "var(--shell-hairline)",
        background: "#ffffff",
      }}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-5 text-sm md:flex-row md:items-center md:justify-between md:px-8 md:py-6">
        <div
          className="flex items-start gap-3"
          style={{ color: "var(--shell-ink)" }}
        >
          <LifeBuoy
            size={16}
            strokeWidth={1.75}
            className="mt-0.5"
            style={{ color: "var(--shell-accent)" }}
          />
          <div>
            <div className="font-medium">Questions? You can always ask.</div>
            <p
              className="mt-0.5 text-xs"
              style={{ color: "var(--shell-muted)" }}
            >
              The case manager replies within one school day. Translator help
              is available.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-ink)",
            }}
          >
            <ScrollText size={12} strokeWidth={1.75} />
            Your rights, in plain language
          </button>
          {hideAskCta ? null : (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              Ask the team
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}

function familyInitials(persona: ActingPersona): string {
  const first = persona.displayName.trim().split(/\s+/)[0] ?? "";
  return first[0]?.toUpperCase() ?? "•";
}

function firstName(persona: ActingPersona): string {
  return persona.displayName.trim().split(/\s+/)[0] ?? persona.displayName;
}
