import { Home } from "lucide-react";
import Link from "next/link";
import { AppShell } from "../../../components/shell/app-shell";
import { PageHeader } from "../../../components/shell/page-header";
import { adminNav } from "../../../lib/admin-nav";
import { getServices } from "../../../lib/composition";
import {
  getCurrentPersona,
  requirePersonaKind,
} from "../../../lib/persona";

export default async function AdminFamiliesIndex() {
  const persona = await getCurrentPersona();
  requirePersonaKind(persona, ["administrator"]);

  const services = await getServices();
  const edges = await services.rights.loadActiveEdges(services.db);

  const guardianStudentMap = new Map<string, Set<string>>();
  for (const e of edges) {
    if (
      e.predicate === "GUARDIAN_OF" &&
      e.subjectKind === "person" &&
      e.objectKind === "student"
    ) {
      const set = guardianStudentMap.get(e.subjectId) ?? new Set<string>();
      set.add(e.objectId);
      guardianStudentMap.set(e.subjectId, set);
    }
  }

  const guardianIds = Array.from(guardianStudentMap.keys());
  const guardians =
    guardianIds.length > 0
      ? await services.directory.listUsersById(services.db, guardianIds)
      : [];

  const rows = guardians
    .map((g) => ({
      id: g.id,
      name:
        `${g.givenName ?? ""} ${g.familyName ?? ""}`.trim() ||
        g.email ||
        "Unnamed family",
      email: g.email ?? null,
      childCount: guardianStudentMap.get(g.id)?.size ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AppShell persona={persona} nav={adminNav}>
      <PageHeader
        eyebrow="Admin · Families"
        title="Family directory"
        description={`${rows.length} ${rows.length === 1 ? "family" : "families"} with active guardian-of edges in the rights graph.`}
      />
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-8 md:py-8">
        {rows.length === 0 ? (
          <p
            className="rounded-md border bg-white px-4 py-3 text-sm"
            style={{
              borderColor: "var(--shell-hairline)",
              color: "var(--shell-muted)",
            }}
          >
            No active guardians on file.
          </p>
        ) : (
          <ul
            className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border md:grid-cols-2"
            style={{
              borderColor: "var(--shell-hairline)",
              background: "var(--shell-hairline)",
            }}
          >
            {rows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/admin/families/${r.id}`}
                  className="flex items-center gap-3 bg-white px-4 py-3 hover:bg-[#fafaff]"
                >
                  <span
                    aria-hidden
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
                    style={{
                      background: "#eef0fb",
                      color: "var(--shell-accent)",
                    }}
                  >
                    <Home size={15} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-medium"
                      style={{ color: "var(--shell-ink)" }}
                    >
                      {r.name}
                    </div>
                    <div
                      className="mt-0.5 text-xs"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {r.email ?? "no email on file"} ·{" "}
                      {r.childCount}{" "}
                      {r.childCount === 1 ? "child" : "children"}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
