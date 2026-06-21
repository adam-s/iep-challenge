import { ChevronRight, GripVertical, ChevronDown } from "lucide-react";
import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";

export default function ListsGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Lists"
      title="Rows, at every density."
      description="Single-line for indexes. Two-line for context. Three-line for decisions. Add the avatar only when identity matters."
    >
      <Specimen label="Avatar + two lines">
        <Card>
          {["Alex R.", "Maria S.", "Jordan P."].map((n) => (
            <li key={n} className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium" style={{ background: "#e7e7ec", color: "var(--shell-ink)" }}>
                {n.split(" ")[0][0]}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>{n}</div>
                <div className="text-xs" style={{ color: "var(--shell-muted)" }}>Grade 3 · plan active</div>
              </div>
              <ChevronRight size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
            </li>
          ))}
        </Card>
      </Specimen>
      <Specimen label="Status row · with dot">
        <Card>
          {[
            ["Family signed consent", "#1f6f44"],
            ["Observation 1 of 3 complete", "#5e6ad2"],
            ["Re-evaluation 4 days overdue", "#c4564a"],
          ].map(([label, color]) => (
            <li key={label} className="flex items-center justify-between gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
              <span className="flex items-center gap-2 text-sm" style={{ color: "var(--shell-ink)" }}>
                <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                {label}
              </span>
              <span className="font-mono text-xs" style={{ color: "var(--shell-muted)" }}>13 May</span>
            </li>
          ))}
        </Card>
      </Specimen>
      <Specimen label="Action row · with right-side actions">
        <Card>
          {[
            "Draft plan for Noah C.",
            "Notice of meeting · Theo B.",
            "Year-end checklist sign-off",
          ].map((t) => (
            <li key={t} className="flex items-center justify-between gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
              <div>
                <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>{t}</div>
                <div className="text-xs" style={{ color: "var(--shell-muted)" }}>Due May 18</div>
              </div>
              <div className="flex gap-2">
                <button className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}>Snooze</button>
                <button className="rounded-md px-2 py-1 text-xs font-medium text-white" style={{ background: "var(--shell-accent)" }}>Open</button>
              </div>
            </li>
          ))}
        </Card>
      </Specimen>
      <Specimen label="Expandable">
        <Card>
          {[
            { t: "Family preferences", open: true },
            { t: "Service minutes by domain", open: false },
            { t: "Outside reports", open: false },
          ].map((r) => (
            <li key={r.t} className="px-4 py-3" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
              <button className="flex w-full items-center justify-between text-left">
                <span className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>{r.t}</span>
                <ChevronDown
                  size={14}
                  strokeWidth={1.75}
                  style={{
                    color: "var(--shell-muted)",
                    transform: r.open ? "rotate(0deg)" : "rotate(-90deg)",
                  }}
                />
              </button>
              {r.open ? (
                <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
                  Prefers afternoon calls. Works mornings. Marco prefers Spanish-language phone.
                </p>
              ) : null}
            </li>
          ))}
        </Card>
      </Specimen>
      <Specimen label="Drag-handle row">
        <Card>
          {["Front-loading routine", "Reset-room break", "Quiet check-in"].map((t) => (
            <li key={t} className="flex items-center gap-3 px-2 py-2" style={{ borderBottom: "1px solid var(--shell-hairline)" }}>
              <GripVertical size={14} strokeWidth={1.5} style={{ color: "var(--shell-muted)" }} />
              <span className="text-sm" style={{ color: "var(--shell-ink)" }}>{t}</span>
            </li>
          ))}
        </Card>
      </Specimen>
    </GalleryFrame>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <ul className="overflow-hidden rounded-lg border bg-white" style={{ borderColor: "var(--shell-hairline)" }}>
      {children}
    </ul>
  );
}
