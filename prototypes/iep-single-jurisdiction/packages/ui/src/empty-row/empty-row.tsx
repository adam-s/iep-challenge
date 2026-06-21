import * as React from "react";

// Calm "nothing to show" row inside hairline-bordered sections.
// Distinct from EmptyState (which is a page-level surface with icon +
// heading + actions) and from CalmCard (which is wider and used by
// family surfaces). Promoted from apps/web per ledger r19; ~35 call
// sites in apps/web/src/app/** shared the same hand-rolled pattern.
//
// Visual: rounded-lg card, white surface, hairline border, centered
// muted label. Tokens come from the --shell-* set defined in apps/web's
// globals.css so the row stays visually consistent with the rest of
// the shell chrome.

export interface EmptyRowProps {
  label: string;
}

export function EmptyRow({ label }: EmptyRowProps): React.ReactElement {
  return (
    <div
      className="rounded-lg border bg-white px-4 py-6 text-center text-sm"
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-muted)",
      }}
    >
      {label}
    </div>
  );
}
