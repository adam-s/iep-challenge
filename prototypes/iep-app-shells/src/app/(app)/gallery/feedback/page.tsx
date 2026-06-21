import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";

export default function FeedbackGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Feedback"
      title="Tell the user, gently."
      description="Toasts confirm; callouts caution; banners persist; skeletons stand in. Volume matched to consequence."
    >
      <Specimen label="Toast · success">
        <Toast tone="good" title="Notice sent to family" detail="Routed by their preferred channel · 4:02 pm" />
      </Specimen>
      <Specimen label="Toast · error">
        <Toast tone="warn" title="Couldn't reach the directory" detail="Try again, or skip — you can pull the roster later." />
      </Specimen>
      <Specimen label="Callout · informational">
        <Callout tone="info" title="Two evaluations remain in the window.">
          The team has 12 school days. Plan early so a reschedule doesn't push past the wall.
        </Callout>
      </Specimen>
      <Specimen label="Callout · warning">
        <Callout tone="warn" title="Consent is required first.">
          A re-evaluation cannot start until the family signs the consent form.
        </Callout>
      </Specimen>
      <Specimen label="Banner · persistent">
        <div
          className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3"
          style={{ borderColor: "#e6c4be", background: "#fdf6f4" }}
        >
          <span className="text-sm" style={{ color: "#7d342c" }}>
            Year-end compliance checklist · three items need your sign-off by May 30.
          </span>
          <button className="rounded-md px-3 py-1 text-sm font-medium text-white" style={{ background: "#a4423a" }}>
            Open checklist
          </button>
        </div>
      </Specimen>
      <Specimen label="Skeleton">
        <div className="space-y-2">
          <div className="h-4 w-2/3 rounded" style={{ background: "#f4f4f7" }} />
          <div className="h-3 w-5/6 rounded" style={{ background: "#f4f4f7" }} />
          <div className="h-3 w-3/5 rounded" style={{ background: "#f4f4f7" }} />
        </div>
      </Specimen>
      <Specimen label="Progress · linear">
        <div className="space-y-3">
          <Progress value={68} label="Reading fluency goal" />
          <Progress value={92} label="Evaluations on track" />
          <Progress value={32} label="Year-end checklist" />
        </div>
      </Specimen>
    </GalleryFrame>
  );
}

function Toast({ tone, title, detail }: { tone: "good" | "warn"; title: string; detail: string }) {
  const palette =
    tone === "good"
      ? { bg: "rgba(58,142,96,0.10)", fg: "#1f6f44", Icon: CheckCircle2 }
      : { bg: "rgba(196,86,74,0.10)", fg: "#a4423a", Icon: AlertCircle };
  return (
    <div
      className="flex w-full max-w-md items-start gap-3 rounded-lg border bg-white p-3 shadow-sm"
      style={{ borderColor: "var(--shell-hairline)" }}
    >
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full" style={{ background: palette.bg, color: palette.fg }}>
        <palette.Icon size={14} strokeWidth={1.75} />
      </span>
      <div className="flex-1">
        <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>{title}</div>
        <div className="text-xs" style={{ color: "var(--shell-muted)" }}>{detail}</div>
      </div>
      <button className="rounded p-1" style={{ color: "var(--shell-muted)" }}>
        <X size={12} strokeWidth={1.75} />
      </button>
    </div>
  );
}

function Callout({
  tone,
  title,
  children,
}: {
  tone: "info" | "warn";
  title: string;
  children: React.ReactNode;
}) {
  const palette =
    tone === "warn"
      ? { border: "#e6c4be", bg: "#fdf6f4", fg: "#a4423a" }
      : { border: "var(--shell-hairline)", bg: "#fafaff", fg: "var(--shell-accent)" };
  return (
    <div className="rounded-lg border p-4" style={{ borderColor: palette.border, background: palette.bg }}>
      <div className="flex items-start gap-2">
        <Info size={14} strokeWidth={1.75} style={{ color: palette.fg, marginTop: 2 }} />
        <div>
          <div className="text-sm font-medium" style={{ color: palette.fg }}>{title}</div>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--shell-ink)" }}>
            {children}
          </p>
        </div>
      </div>
    </div>
  );
}

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span style={{ color: "var(--shell-ink)" }}>{label}</span>
        <span className="font-mono" style={{ color: "var(--shell-muted)" }}>{value}%</span>
      </div>
      <div className="mt-1 h-1.5 w-full rounded-full" style={{ background: "#f4f4f7" }}>
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: "var(--shell-accent)" }} />
      </div>
    </div>
  );
}
