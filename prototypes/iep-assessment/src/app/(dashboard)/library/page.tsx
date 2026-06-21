// /library — placeholder for M3 (cross-student goal/support templates +
// drag-and-drop). M1 ships only the navigation entry so the sidebar isn't
// pointing at a broken route.

export default function LibraryPage() {
  return (
    <main className="flex flex-1 flex-col gap-3 p-8">
      <h2 className="text-xl font-semibold">Library</h2>
      <p className="text-sm text-muted-foreground max-w-2xl">
        Goal and support templates land here in milestone 3, alongside drag-
        and-drop for adding templates to a student&apos;s IEP version. Use the
        Caseload to author goals directly on a student in the meantime.
      </p>
    </main>
  );
}
