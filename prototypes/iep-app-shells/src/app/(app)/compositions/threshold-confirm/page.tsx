import { AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";

export default function ThresholdConfirm() {
  return (
    <div>
      <PageHeader
        eyebrow="Composition · Threshold confirm"
        title="A gate that earns its ceremony."
        description="A casual action wrapped in ceremony reads as anxious. A consequential action without ceremony reads as casual. Match the gate to the moment."
      />
      <div className="mx-auto max-w-3xl px-4 py-5 md:px-8 md:py-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Casual confirm — quiet */}
          <div
            className="rounded-lg border bg-white p-5"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "var(--shell-muted)" }}
            >
              Casual · low stakes
            </div>
            <div className="mt-2 text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
              Save filter?
            </div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--shell-muted)" }}>
              You can change or delete it anytime.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="rounded-md border px-3 py-1.5 text-xs" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}>
                Cancel
              </button>
              <button className="rounded-md px-3 py-1.5 text-xs font-medium text-white" style={{ background: "var(--shell-accent)" }}>
                Save
              </button>
            </div>
          </div>

          {/* Threshold confirm — ceremony */}
          <div
            className="rounded-lg border bg-white p-6"
            style={{
              borderColor: "#e6c4be",
              boxShadow: "0 8px 24px rgba(196, 86, 74, 0.06)",
            }}
          >
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-full" style={{ background: "rgba(196,86,74,0.10)", color: "#a4423a" }}>
              <AlertTriangle size={16} strokeWidth={1.5} />
            </div>
            <div
              className="mt-3 text-[10px] font-medium uppercase tracking-[0.14em]"
              style={{ color: "#a4423a" }}
            >
              Consequential
            </div>
            <h3 className="mt-1 text-base font-semibold tracking-tight" style={{ color: "var(--shell-ink)" }}>
              Issue prior written notice to the Rivera family?
            </h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--shell-muted)" }}>
              Sending starts the response window. The family will see this in
              their preferred channel — English by email, Spanish by phone for
              Marco. Edits after this point are visible to them.
            </p>
            <ul className="mt-4 space-y-1.5 text-xs" style={{ color: "var(--shell-ink)" }}>
              <li>· Recipient: Elena Rivera, Marco Rivera</li>
              <li>· Subject: Annual review · Alex R.</li>
              <li>· Date sent: today, 4:02 pm</li>
            </ul>
            <label className="mt-4 flex items-center gap-2 text-xs" style={{ color: "var(--shell-ink)" }}>
              <input type="checkbox" />
              I&apos;ve read the notice text in the language they read.
            </label>
            <div className="mt-5 flex items-center justify-between">
              <button className="rounded-md border px-3 py-1.5 text-sm" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}>
                Cancel
              </button>
              <button className="rounded-md px-4 py-1.5 text-sm font-medium text-white" style={{ background: "#a4423a" }}>
                Issue notice
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
