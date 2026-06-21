// Empty-thread placeholder for a staff-voice thread-detail surface.
// Lifted from the byte-identical clones at /case-manager,
// /teacher, /specialist, /admin, /audit. One source of truth keeps
// the copy in lockstep when an editor lands a tone tweak.
//
// The two surfaces (audit vs. CM/teacher/specialist/admin) shipped
// with slightly different copy — audit said "No messages on this
// thread yet." while the rest said "No messages in this thread yet."
// The "in" reading is the floor: a thread is a container that holds
// messages. The audit-side variant is reconciled here.

export function EmptyMessages() {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-6 text-center text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      No messages in this thread yet.
    </div>
  );
}
