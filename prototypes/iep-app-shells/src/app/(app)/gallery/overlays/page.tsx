import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";
import { X, Search } from "lucide-react";

export default function OverlaysGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Overlays"
      title="Doors, not windows."
      description="An overlay marks a threshold. Modal for commitment; drawer for context; popover for a footnote; ⌘K for the corridor."
    >
      <Specimen label="Modal" hint="Static preview, not interactive.">
        <ModalPreview />
      </Specimen>
      <Specimen label="Drawer · right">
        <DrawerPreview />
      </Specimen>
      <Specimen label="Popover">
        <PopoverPreview />
      </Specimen>
      <Specimen label="Command palette · ⌘K">
        <CommandPreview />
      </Specimen>
      <Specimen label="Tooltip">
        <span
          className="relative inline-flex rounded-md border bg-white px-3 py-1.5 text-sm"
          style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
        >
          Schedule meeting
          <span
            className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-1 text-xs text-white"
            style={{ background: "var(--shell-ink)" }}
          >
            Sends invites to the team
          </span>
        </span>
      </Specimen>
    </GalleryFrame>
  );
}

function ModalPreview() {
  return (
    <div
      className="relative w-full max-w-xl overflow-hidden rounded-lg border bg-white shadow-md"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header
        className="flex items-center justify-between px-5 py-3"
        style={{ borderBottom: "1px solid var(--shell-hairline)" }}
      >
        <div>
          <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>Issue prior written notice</div>
          <div className="text-xs" style={{ color: "var(--shell-muted)" }}>This action notifies the family and starts the response window.</div>
        </div>
        <X size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
      </header>
      <div className="px-5 py-5 text-sm" style={{ color: "var(--shell-ink)" }}>
        Confirm the recipient address and language. Edits made after sending will be visible to the family.
      </div>
      <footer
        className="flex items-center justify-end gap-2 px-5 py-3"
        style={{ borderTop: "1px solid var(--shell-hairline)", background: "#fafafc" }}
      >
        <button className="rounded-md border px-3 py-1.5 text-sm" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}>
          Cancel
        </button>
        <button className="rounded-md px-3 py-1.5 text-sm font-medium text-white" style={{ background: "var(--shell-accent)" }}>
          Send notice
        </button>
      </footer>
    </div>
  );
}

function DrawerPreview() {
  return (
    <div
      className="ml-auto w-full max-w-sm rounded-l-lg border-l border-y bg-white shadow-md"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <header className="flex items-center justify-between px-5 py-3" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>Alex R.</div>
        <X size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
      </header>
      <div className="px-5 py-4 space-y-3 text-sm">
        <div style={{ color: "var(--shell-muted)" }}>Grade 3 · Lincoln Elementary</div>
        <div style={{ color: "var(--shell-ink)" }}>Next milestone — annual review on Thursday May 14.</div>
        <button className="w-full rounded-md px-3 py-1.5 text-sm font-medium text-white" style={{ background: "var(--shell-accent)" }}>
          Open full record
        </button>
      </div>
    </div>
  );
}

function PopoverPreview() {
  return (
    <div className="relative inline-block">
      <button
        className="rounded-md border bg-white px-3 py-1.5 text-sm"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
      >
        Why this number?
      </button>
      <div
        className="absolute left-0 top-full mt-2 w-72 rounded-md border bg-white p-3 text-xs leading-relaxed shadow-md"
        style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}
      >
        Compliance is the share of plan deadlines met on time over the last 30 days, weighted by severity.
      </div>
    </div>
  );
}

function CommandPreview() {
  return (
    <div
      className="w-full max-w-xl overflow-hidden rounded-lg border bg-white shadow-md"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
        <Search size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
        <input
          className="flex-1 bg-transparent text-sm outline-none"
          placeholder="Jump to student, draft, or template"
          defaultValue="al"
        />
        <span className="font-mono text-[10px]" style={{ color: "var(--shell-muted)" }}>⌘K</span>
      </div>
      <ul>
        {[
          { kind: "Student", label: "Alex R.", hint: "Grade 3 · Lincoln" },
          { kind: "Template", label: "Annual review notice", hint: "Last used today" },
          { kind: "Draft", label: "Alex R. — plan v2", hint: "Edited 2h ago" },
        ].map((row, i) => (
          <li
            key={row.label}
            className="flex items-center justify-between gap-3 px-4 py-2.5"
            style={{ background: i === 0 ? "#f4f4f7" : "transparent" }}
          >
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em]" style={{ color: "var(--shell-muted)" }}>
                {row.kind}
              </span>
              <span className="text-sm" style={{ color: "var(--shell-ink)" }}>{row.label}</span>
            </div>
            <span className="text-xs" style={{ color: "var(--shell-muted)" }}>{row.hint}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
