import { ChevronRight, ChevronLeft } from "lucide-react";
import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";

export default function NavigationGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Navigation"
      title="Corridors."
      description="Each navigation pattern is a corridor between rooms. Pick the one that matches the journey, not the screen."
    >
      <Specimen label="Top tabs">
        <nav className="flex gap-6 border-b" style={{ borderColor: "var(--shell-hairline)" }}>
          {["Plan", "Evaluations", "Services", "History"].map((t, i) => (
            <button
              key={t}
              className="-mb-px pb-2 text-sm"
              style={{
                borderBottom: i === 0 ? "2px solid var(--shell-accent)" : "2px solid transparent",
                color: i === 0 ? "var(--shell-ink)" : "var(--shell-muted)",
                fontWeight: i === 0 ? 500 : 400,
              }}
            >
              {t}
            </button>
          ))}
        </nav>
      </Specimen>
      <Specimen label="Pill nav">
        <div className="inline-flex gap-1 rounded-full border p-1" style={{ borderColor: "var(--shell-hairline)" }}>
          {["Today", "This week", "This month"].map((t, i) => (
            <button
              key={t}
              className="rounded-full px-3 py-1 text-xs"
              style={{
                background: i === 1 ? "var(--shell-accent)" : "transparent",
                color: i === 1 ? "#fff" : "var(--shell-ink)",
                fontWeight: i === 1 ? 500 : 400,
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </Specimen>
      <Specimen label="Breadcrumbs">
        <nav className="flex items-center gap-1 text-xs" style={{ color: "var(--shell-muted)" }}>
          <span>Home</span>
          <ChevronRight size={11} strokeWidth={1.75} />
          <span>Students</span>
          <ChevronRight size={11} strokeWidth={1.75} />
          <span style={{ color: "var(--shell-ink)" }}>Alex R.</span>
        </nav>
      </Specimen>
      <Specimen label="Segmented control">
        <div className="inline-flex overflow-hidden rounded-md border text-xs" style={{ borderColor: "var(--shell-hairline)" }}>
          {["Month", "Week", "Agenda"].map((v, i) => (
            <button
              key={v}
              className="px-3 py-1.5"
              style={{
                background: i === 0 ? "#f4f4f7" : "transparent",
                color: i === 0 ? "var(--shell-ink)" : "var(--shell-muted)",
                borderRight: i < 2 ? "1px solid var(--shell-hairline)" : "none",
              }}
            >
              {v}
            </button>
          ))}
        </div>
      </Specimen>
      <Specimen label="Pagination · numeric">
        <div className="inline-flex items-center gap-1">
          <button className="rounded-md border p-1.5" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}>
            <ChevronLeft size={12} strokeWidth={1.75} />
          </button>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              className="rounded-md border px-2.5 py-1 font-mono text-xs"
              style={{
                borderColor: n === 2 ? "var(--shell-accent)" : "var(--shell-hairline)",
                background: n === 2 ? "rgba(94,106,210,0.08)" : "transparent",
                color: n === 2 ? "var(--shell-accent)" : "var(--shell-ink)",
              }}
            >
              {n}
            </button>
          ))}
          <button className="rounded-md border p-1.5" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-muted)" }}>
            <ChevronRight size={12} strokeWidth={1.75} />
          </button>
        </div>
      </Specimen>
      <Specimen label="Stepper">
        <ol className="flex items-center gap-3">
          {["Existing data", "New assessments", "Team & timeline", "Review"].map((s, i) => (
            <li key={s} className="flex items-center gap-2 text-xs">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full font-mono"
                style={{
                  background: i < 2 ? "var(--shell-accent)" : i === 2 ? "rgba(94,106,210,0.12)" : "#f4f4f7",
                  color: i < 2 ? "#fff" : i === 2 ? "var(--shell-accent)" : "var(--shell-muted)",
                  fontSize: 10,
                }}
              >
                {i + 1}
              </span>
              <span style={{ color: i === 2 ? "var(--shell-ink)" : "var(--shell-muted)" }}>{s}</span>
              {i < 3 ? <span style={{ color: "var(--shell-hairline)" }}>—</span> : null}
            </li>
          ))}
        </ol>
      </Specimen>
    </GalleryFrame>
  );
}
