import { ArrowUpDown, MoreHorizontal } from "lucide-react";
import { GalleryFrame, Specimen } from "@/components/gallery/gallery-frame";
import { students } from "@/lib/sample-data";
import { formatShortDay } from "@/lib/format";

export default function TablesGallery() {
  return (
    <GalleryFrame
      eyebrow="Gallery · Tables"
      title="Tables, at the right density."
      description="Hairlines do the work, not zebra striping. Mono for tabular columns. The row is the unit; bulk actions appear when you commit."
    >
      <Specimen label="Comfortable · sortable">
        <div className="overflow-hidden rounded-lg border bg-white" style={{ borderColor: "var(--shell-hairline)" }}>
          <table className="w-full">
            <thead className="text-left text-[10px] font-medium uppercase tracking-[0.12em]" style={{ color: "var(--shell-muted)", background: "#fafafc" }}>
              <tr>
                <th className="px-4 py-2"><SortHeader label="Student" /></th>
                <th className="px-4 py-2"><SortHeader label="Grade" /></th>
                <th className="px-4 py-2">Plan</th>
                <th className="px-4 py-2 text-right">Next milestone</th>
              </tr>
            </thead>
            <tbody>
              {students.slice(0, 6).map((s) => (
                <tr key={s.id} style={{ borderTop: "1px solid var(--shell-hairline)" }}>
                  <td className="px-4 py-3 text-sm" style={{ color: "var(--shell-ink)" }}>{s.shortName}</td>
                  <td className="px-4 py-3 text-sm font-mono" style={{ color: "var(--shell-muted)" }}>{s.grade}</td>
                  <td className="px-4 py-3 text-sm" style={{ color: "var(--shell-ink)" }}>{s.planStatus}</td>
                  <td className="px-4 py-3 text-right text-xs font-mono" style={{ color: "var(--shell-muted)" }}>
                    {formatShortDay(s.nextDeadline.date)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Specimen>
      <Specimen label="Dense">
        <div className="overflow-hidden rounded-lg border bg-white" style={{ borderColor: "var(--shell-hairline)" }}>
          <table className="w-full">
            <thead className="text-left text-[10px] font-medium uppercase tracking-[0.12em]" style={{ color: "var(--shell-muted)", background: "#fafafc" }}>
              <tr>
                <th className="px-3 py-1.5">Student</th>
                <th className="px-3 py-1.5">Grade</th>
                <th className="px-3 py-1.5">Plan</th>
                <th className="px-3 py-1.5 text-right">Next</th>
              </tr>
            </thead>
            <tbody>
              {students.slice(0, 8).map((s) => (
                <tr key={s.id} style={{ borderTop: "1px solid var(--shell-hairline)" }}>
                  <td className="px-3 py-1.5 text-xs" style={{ color: "var(--shell-ink)" }}>{s.shortName}</td>
                  <td className="px-3 py-1.5 text-xs font-mono" style={{ color: "var(--shell-muted)" }}>{s.grade}</td>
                  <td className="px-3 py-1.5 text-xs" style={{ color: "var(--shell-muted)" }}>{s.planStatus}</td>
                  <td className="px-3 py-1.5 text-right text-xs font-mono" style={{ color: "var(--shell-muted)" }}>
                    {formatShortDay(s.nextDeadline.date)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Specimen>
      <Specimen label="With bulk-action bar">
        <div className="overflow-hidden rounded-lg border bg-white" style={{ borderColor: "var(--shell-hairline)" }}>
          <header className="flex items-center justify-between px-4 py-2 text-xs" style={{ background: "rgba(94,106,210,0.06)", borderBottom: "1px solid var(--shell-hairline)" }}>
            <span style={{ color: "var(--shell-ink)" }}><strong>3</strong> students selected</span>
            <div className="flex gap-2">
              <button className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}>Send notice</button>
              <button className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--shell-hairline)", color: "var(--shell-ink)" }}>Export</button>
            </div>
          </header>
          <table className="w-full">
            <thead className="text-left text-[10px] font-medium uppercase tracking-[0.12em]" style={{ color: "var(--shell-muted)", background: "#fafafc" }}>
              <tr>
                <th className="w-8 px-3 py-2"></th>
                <th className="px-3 py-2">Student</th>
                <th className="px-3 py-2">Grade</th>
                <th className="px-3 py-2 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {students.slice(0, 4).map((s, i) => (
                <tr key={s.id} style={{ borderTop: "1px solid var(--shell-hairline)" }}>
                  <td className="px-3 py-2">
                    <input type="checkbox" defaultChecked={i < 3} />
                  </td>
                  <td className="px-3 py-2 text-sm" style={{ color: "var(--shell-ink)" }}>{s.shortName}</td>
                  <td className="px-3 py-2 text-sm font-mono" style={{ color: "var(--shell-muted)" }}>{s.grade}</td>
                  <td className="px-3 py-2 text-right">
                    <MoreHorizontal size={14} strokeWidth={1.75} style={{ color: "var(--shell-muted)" }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Specimen>
    </GalleryFrame>
  );
}

function SortHeader({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      <ArrowUpDown size={10} strokeWidth={1.75} />
    </span>
  );
}
