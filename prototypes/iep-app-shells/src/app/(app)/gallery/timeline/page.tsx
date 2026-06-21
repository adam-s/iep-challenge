import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";
import { audit } from "@/lib/sample-data";
import { formatRelativeDate } from "@/lib/format";

export default function TimelineGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Timeline"
      title="Activity, in time."
      description="Type and hairlines carry the rhythm. No dots-and-rails decoration — the timestamp is the spine."
    >
      <Specimen label="Activity feed · editorial">
        <ol className="space-y-0">
          {audit.slice(0, 6).map((e) => (
            <li
              key={e.id}
              className="grid grid-cols-[80px_1fr] gap-4 py-3"
              style={{ borderBottom: "1px solid var(--shell-hairline)" }}
            >
              <span className="font-mono text-[11px]" style={{ color: "var(--shell-muted)" }}>
                {formatRelativeDate(e.at)}
              </span>
              <div>
                <div className="text-sm" style={{ color: "var(--shell-ink)" }}>
                  <span className="font-medium">{e.actorInitials}</span>{" "}
                  <span style={{ color: "var(--shell-muted)" }}>{e.verb}</span>{" "}
                  {e.object}
                </div>
                {e.context ? (
                  <div className="text-xs" style={{ color: "var(--shell-muted)" }}>{e.context}</div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </Specimen>
      <Specimen label="Audit timeline · with role">
        <ol className="space-y-3">
          {audit.slice(0, 5).map((e) => (
            <li key={e.id} className="rounded-md border bg-white p-3" style={{ borderColor: "var(--shell-hairline)" }}>
              <div className="flex items-baseline justify-between text-xs">
                <span style={{ color: "var(--shell-ink)" }}>
                  <span className="font-medium">{e.actorInitials}</span> · {e.actorRole}
                </span>
                <span className="font-mono text-[10px]" style={{ color: "var(--shell-muted)" }}>
                  {formatRelativeDate(e.at)}
                </span>
              </div>
              <div className="mt-1 text-sm" style={{ color: "var(--shell-ink)" }}>
                <span style={{ color: "var(--shell-muted)" }}>{e.verb}</span> {e.object}
              </div>
            </li>
          ))}
        </ol>
      </Specimen>
      <Specimen label="Version history · simple">
        <ol className="space-y-0">
          {[
            { v: "v3", note: "Fluency goal raised to grade 5 norms", when: "today, 8:51 am", who: "AR" },
            { v: "v2", note: "Speech & language section added", when: "yesterday", who: "LT" },
            { v: "v1", note: "Draft created from template", when: "3 days ago", who: "AR" },
          ].map((row) => (
            <li
              key={row.v}
              className="grid grid-cols-[64px_1fr_auto] items-baseline gap-4 py-2.5"
              style={{ borderBottom: "1px dashed var(--shell-hairline)" }}
            >
              <span className="font-mono text-xs" style={{ color: "var(--shell-accent)" }}>{row.v}</span>
              <span className="text-sm" style={{ color: "var(--shell-ink)" }}>{row.note}</span>
              <span className="font-mono text-[10px] text-right" style={{ color: "var(--shell-muted)" }}>
                {row.who} · {row.when}
              </span>
            </li>
          ))}
        </ol>
      </Specimen>
    </GalleryFrame>
  );
}
