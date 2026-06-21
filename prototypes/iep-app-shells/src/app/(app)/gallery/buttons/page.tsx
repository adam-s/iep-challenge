import { Plus, Loader2 } from "lucide-react";
import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";

const sizes = [
  { name: "xs", padX: 8, padY: 4, font: 12 },
  { name: "sm", padX: 12, padY: 6, font: 13 },
  { name: "md", padX: 14, padY: 8, font: 14 },
  { name: "lg", padX: 18, padY: 10, font: 15 },
];

export default function ButtonsGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Buttons"
      title="Solid, soft, outline, ghost."
      description="One accent. Four sizes. Loading and disabled states. Hover lifts the tint, not the shadow."
    >
      <Specimen label="Solid" hint="Primary action only. One per surface, ideally.">
        <Row>
          {sizes.map((s) => (
            <button
              key={s.name}
              className="rounded-md font-medium text-white"
              style={{
                background: "var(--shell-accent)",
                padding: `${s.padY}px ${s.padX}px`,
                fontSize: s.font,
              }}
            >
              Schedule meeting
            </button>
          ))}
        </Row>
      </Specimen>
      <Specimen label="Soft" hint="Secondary. Tinted background, not bordered.">
        <Row>
          {sizes.map((s) => (
            <button
              key={s.name}
              className="rounded-md font-medium"
              style={{
                background: "rgba(94,106,210,0.10)",
                color: "var(--shell-accent)",
                padding: `${s.padY}px ${s.padX}px`,
                fontSize: s.font,
              }}
            >
              Save draft
            </button>
          ))}
        </Row>
      </Specimen>
      <Specimen label="Outline" hint="Tertiary or alternate.">
        <Row>
          {sizes.map((s) => (
            <button
              key={s.name}
              className="rounded-md border"
              style={{
                borderColor: "var(--shell-hairline)",
                color: "var(--shell-ink)",
                padding: `${s.padY}px ${s.padX}px`,
                fontSize: s.font,
              }}
            >
              Cancel
            </button>
          ))}
        </Row>
      </Specimen>
      <Specimen label="Ghost" hint="Toolbar / icon button context.">
        <Row>
          {sizes.map((s) => (
            <button
              key={s.name}
              className="rounded-md hover:bg-[#f4f4f7]"
              style={{
                color: "var(--shell-ink)",
                padding: `${s.padY}px ${s.padX}px`,
                fontSize: s.font,
              }}
            >
              More
            </button>
          ))}
        </Row>
      </Specimen>
      <Specimen label="With icon">
        <Row>
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Plus size={13} strokeWidth={2} /> New task
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm"
            style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}
          >
            <Plus size={13} strokeWidth={2} /> Add note
          </button>
        </Row>
      </Specimen>
      <Specimen label="Loading + disabled">
        <Row>
          <button
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)" }}
          >
            <Loader2 size={13} strokeWidth={2} className="animate-spin" /> Saving…
          </button>
          <button
            disabled
            className="rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: "var(--shell-accent)", opacity: 0.5 }}
          >
            Submit
          </button>
        </Row>
      </Specimen>
      <Specimen label="Destructive" hint="Earned ceremony only.">
        <button
          className="rounded-md border px-3 py-1.5 text-sm"
          style={{ borderColor: "#e6c4be", background: "#fdf6f4", color: "#a4423a" }}
        >
          Withdraw consent
        </button>
      </Specimen>
    </GalleryFrame>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}
