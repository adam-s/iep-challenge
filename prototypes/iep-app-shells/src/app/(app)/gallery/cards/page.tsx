import { TrendingUp, Sparkles, AlertCircle, Folder, ArrowRight } from "lucide-react";
import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";
import { MiniSparkline } from "@/components/charts/sparkline";

export default function CardsGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Cards"
      title="Cards vary by importance."
      description="Never an identical grid. The hero is bigger; the satellites breathe. Disclosure cards do their own job."
    >
      <Specimen label="KPI tile · plain">
        <div
          className="w-full max-w-xs rounded-lg border bg-white p-4"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div className="text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "var(--shell-muted)" }}>
            Active caseload
          </div>
          <div className="mt-2 font-mono font-semibold" style={{ fontSize: 28, color: "var(--shell-ink)" }}>
            38
          </div>
          <div className="mt-1 text-xs" style={{ color: "var(--shell-muted)" }}>
            students · Lincoln Elementary
          </div>
        </div>
      </Specimen>
      <Specimen label="Stat with delta">
        <div className="w-full max-w-xs rounded-lg border bg-white p-4" style={{ borderColor: "var(--shell-hairline)" }}>
          <div className="text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "var(--shell-muted)" }}>
            Compliance rate
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono font-semibold" style={{ fontSize: 28, color: "var(--shell-ink)" }}>
              97%
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px]" style={{ background: "rgba(58,142,96,0.12)", color: "#1f6f44" }}>
              <TrendingUp size={10} strokeWidth={2} /> +1
            </span>
          </div>
        </div>
      </Specimen>
      <Specimen label="Sparkline tile">
        <div className="w-full max-w-xs rounded-lg border bg-white p-4" style={{ borderColor: "var(--shell-hairline)" }}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: "var(--shell-muted)" }}>
              Evaluations · 7 days
            </span>
            <MiniSparkline data={[3, 5, 4, 7, 6, 9, 8]} width={56} height={20} />
          </div>
          <div className="mt-2 font-mono font-semibold" style={{ fontSize: 24, color: "var(--shell-ink)" }}>
            42
          </div>
        </div>
      </Specimen>
      <Specimen label="Action tile · clickable">
        <button className="w-full max-w-xs rounded-lg border bg-white p-4 text-left transition-colors hover:bg-[#fafaff]" style={{ borderColor: "var(--shell-hairline)" }}>
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-md" style={{ background: "rgba(94,106,210,0.10)", color: "var(--shell-accent)" }}>
            <Sparkles size={16} strokeWidth={1.75} />
          </div>
          <div className="mt-3 text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Start a re-evaluation
          </div>
          <div className="mt-1 text-xs" style={{ color: "var(--shell-muted)" }}>
            Pull existing data, decide what's new.
          </div>
          <div className="mt-3 inline-flex items-center gap-1 text-xs font-medium" style={{ color: "var(--shell-accent)" }}>
            Open
            <ArrowRight size={11} strokeWidth={2} />
          </div>
        </button>
      </Specimen>
      <Specimen label="Disclosure card · earned ceremony" hint="The only place verbatim regulation text appears.">
        <div className="w-full max-w-xl rounded-lg border" style={{ borderColor: "#e6c4be", background: "#fdf6f4" }}>
          <div className="flex items-start gap-3 px-5 py-4">
            <AlertCircle size={16} strokeWidth={1.5} style={{ color: "#a4423a" }} />
            <div>
              <div className="text-sm font-medium" style={{ color: "#a4423a" }}>
                Consent is required before this step.
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "#7d342c" }}>
                A re-evaluation cannot begin until the family signs the
                informed-consent form. Send the form by their preferred
                channel; the timeline starts only after we receive it back.
              </p>
            </div>
          </div>
        </div>
      </Specimen>
      <Specimen label="Empty card · with personality">
        <div
          className="w-full max-w-md rounded-lg border bg-white p-6 text-center"
          style={{ borderColor: "var(--shell-hairline)" }}
        >
          <div
            className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full"
            style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
          >
            <Folder size={16} strokeWidth={1.5} />
          </div>
          <div className="mt-3 text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
            Nothing filed here yet.
          </div>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
            Drop a report or use the New plan button — the cabinet stays out of the way.
          </p>
          <button
            className="mt-4 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            New plan
          </button>
        </div>
      </Specimen>
    </GalleryFrame>
  );
}
