import Link from "next/link";
import { redirect } from "next/navigation";
import { getActingPersona, listPersonaOptions } from "@/lib/rights/persona";
import { PersonaSwitcher } from "@/components/primitives/PersonaSwitcher";

export default async function FamilyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const persona = await getActingPersona();

  if (persona.kind !== "family") {
    redirect("/");
  }

  const options = await listPersonaOptions();

  return (
    <div className="mx-auto flex min-h-svh max-w-[44rem] flex-col bg-bg-canvas">
      <header className="flex items-center justify-between border-b border-border-hairline bg-bg-surface px-4 py-3">
        <Link href="/family" className="text-body font-heading text-fg-default">
          Waypoint
        </Link>
        <span className="text-label text-fg-muted">{persona.displayName}</span>
      </header>
      <nav className="flex items-center gap-4 border-b border-border-hairline bg-bg-surface px-4 py-2 text-label">
        <Link
          href="/family"
          className="text-fg-default hover:underline"
        >
          Home
        </Link>
        <Link
          href="/family/progress"
          className="text-fg-default hover:underline"
        >
          Progress
        </Link>
        <Link
          href="/family/messages"
          className="text-fg-default hover:underline"
        >
          Messages
        </Link>
      </nav>
      <main className="flex-1 px-4 py-6">{children}</main>
      <footer className="border-t border-border-hairline bg-bg-surface px-4 py-3">
        <PersonaSwitcher current={persona} options={options} />
      </footer>
    </div>
  );
}
