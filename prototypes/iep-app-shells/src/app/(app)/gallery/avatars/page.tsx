import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";
import { staff } from "@/lib/sample-data";

export default function AvatarsGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Avatars"
      title="Identity, gently."
      description="Initials over color blocks. Stacks for teams. Status dots only when presence is load-bearing."
    >
      <Specimen label="Single · three sizes">
        <Row>
          <Avatar initials="AR" size={28} />
          <Avatar initials="AR" size={40} />
          <Avatar initials="AR" size={56} />
        </Row>
      </Specimen>
      <Specimen label="With status dot · presence">
        <Row>
          <Avatar initials="SC" size={40} status="online" />
          <Avatar initials="MJ" size={40} status="away" />
          <Avatar initials="LT" size={40} status="offline" />
        </Row>
      </Specimen>
      <Specimen label="With role chip">
        <div className="flex items-center gap-3">
          <Avatar initials="DK" size={36} />
          <div>
            <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>Devon K.</div>
            <span
              className="mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px]"
              style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
            >
              School psychologist
            </span>
          </div>
        </div>
      </Specimen>
      <Specimen label="Group · stacked">
        <div className="flex -space-x-2">
          {staff.slice(0, 5).map((s) => (
            <Avatar key={s.id} initials={s.initials} size={28} ring />
          ))}
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[10px] font-medium ring-2 ring-white"
            style={{ border: "1px solid var(--shell-hairline)", color: "var(--shell-muted)" }}
          >
            +3
          </div>
        </div>
      </Specimen>
      <Specimen label="Fallback · system">
        <Row>
          <Avatar initials="?" size={36} variant="muted" />
          <Avatar initials="?" size={36} variant="ghost" />
        </Row>
      </Specimen>
    </GalleryFrame>
  );
}

function Avatar({
  initials,
  size = 40,
  status,
  ring,
  variant,
}: {
  initials: string;
  size?: number;
  status?: "online" | "away" | "offline";
  ring?: boolean;
  variant?: "muted" | "ghost";
}) {
  const bg = variant === "muted" ? "#e7e7ec" : variant === "ghost" ? "transparent" : "var(--shell-accent)";
  const fg = variant ? "var(--shell-ink)" : "#fff";
  return (
    <span className="relative inline-flex">
      <span
        className={`inline-flex items-center justify-center rounded-full font-medium ${ring ? "ring-2 ring-white" : ""}`}
        style={{
          width: size,
          height: size,
          background: bg,
          color: fg,
          fontSize: size / 2.6,
          border: variant === "ghost" ? "1px dashed var(--shell-hairline)" : undefined,
        }}
      >
        {initials}
      </span>
      {status ? (
        <span
          className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-white"
          style={{
            background:
              status === "online" ? "#3a8e60" : status === "away" ? "#b67623" : "#9ca3af",
          }}
        />
      ) : null}
    </span>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}
