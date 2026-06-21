import Link from "next/link";
import {
  Folder,
  FileText,
  FileSpreadsheet,
  FileAudio,
  FileImage,
  Upload,
  LayoutGrid,
  List,
  ChevronRight,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { fileTree, type FileItem } from "@/lib/sample-data";
import { formatRelativeDate } from "@/lib/format";

function iconFor(kind: FileItem["kind"]) {
  switch (kind) {
    case "folder":
      return Folder;
    case "pdf":
    case "doc":
      return FileText;
    case "sheet":
      return FileSpreadsheet;
    case "audio":
      return FileAudio;
    case "image":
      return FileImage;
    default:
      return FileText;
  }
}

export default function FilesPage() {
  const root = fileTree[0];
  const students = fileTree[1];
  return (
    <div>
      <PageHeader
        eyebrow="Files"
        title="Cabinet"
        description="Documents organized by where they live in the work: students, evaluations, meetings, compliance."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border" style={{ borderColor: "var(--shell-hairline)" }}>
              <button className="px-2 py-1.5" style={{ color: "var(--shell-ink)", background: "#f4f4f7" }}>
                <List size={14} strokeWidth={1.75} />
              </button>
              <button className="px-2 py-1.5" style={{ color: "var(--shell-muted)" }}>
                <LayoutGrid size={14} strokeWidth={1.75} />
              </button>
            </div>
            <button
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
              style={{ background: "var(--shell-accent)" }}
            >
              <Upload size={13} strokeWidth={2} />
              Upload
            </button>
          </div>
        }
      />
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
        <Breadcrumb segments={["Files"]} />
        <section className="mt-6">
          <h2
            className="mb-3 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Folders
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {root.items.map((item) => {
              const Icon = iconFor(item.kind);
              return (
                <li
                  key={item.id}
                  className="rounded-lg border bg-white p-4 transition-colors hover:bg-[#fafaff]"
                  style={{ borderColor: "var(--shell-hairline)" }}
                >
                  <div
                    className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md"
                    style={{ background: "#f4f4f7", color: "var(--shell-accent)" }}
                  >
                    <Icon size={16} strokeWidth={1.75} />
                  </div>
                  <div className="text-sm font-medium" style={{ color: "var(--shell-ink)" }}>
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-xs" style={{ color: "var(--shell-muted)" }}>
                    Modified {formatRelativeDate(item.modified)}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="mt-10">
          <h2
            className="mb-3 text-[10px] font-medium uppercase tracking-[0.14em]"
            style={{ color: "var(--shell-muted)" }}
          >
            Files in Students
          </h2>
          <div
            className="overflow-hidden rounded-lg border bg-white"
            style={{ borderColor: "var(--shell-hairline)" }}
          >
            <div
              className="grid grid-cols-[1fr_140px_160px_120px] gap-3 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.12em]"
              style={{
                color: "var(--shell-muted)",
                borderBottom: "1px solid var(--shell-hairline)",
                background: "#fafafc",
              }}
            >
              <span>Name</span>
              <span>Tags</span>
              <span>Modified</span>
              <span className="text-right">Size</span>
            </div>
            <ul>
              {students.items.map((file) => {
                const Icon = iconFor(file.kind);
                return (
                  <li
                    key={file.id}
                    className="grid grid-cols-[1fr_140px_160px_120px] items-center gap-3 px-4 py-2.5 text-sm"
                    style={{
                      borderBottom: "1px solid var(--shell-hairline)",
                      color: "var(--shell-ink)",
                    }}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        size={14}
                        strokeWidth={1.75}
                        style={{ color: "var(--shell-muted)" }}
                      />
                      <span className="truncate">{file.name}</span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {(file.tags ?? []).map((t) => (
                        <span
                          key={t}
                          className="rounded px-1.5 py-0.5 text-[10px]"
                          style={{ background: "#f4f4f7", color: "var(--shell-muted)" }}
                        >
                          {t}
                        </span>
                      ))}
                    </span>
                    <span className="text-xs" style={{ color: "var(--shell-muted)" }}>
                      {formatRelativeDate(file.modified)} · {file.modifiedBy}
                    </span>
                    <span
                      className="text-right font-mono text-[11px]"
                      style={{ color: "var(--shell-muted)" }}
                    >
                      {file.size ?? "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

function Breadcrumb({ segments }: { segments: string[] }) {
  return (
    <nav
      className="flex items-center gap-1 text-xs"
      style={{ color: "var(--shell-muted)" }}
    >
      <Link href="/" className="hover:underline">
        Home
      </Link>
      {segments.map((s, i) => (
        <span key={s} className="flex items-center gap-1">
          <ChevronRight size={12} strokeWidth={1.75} />
          <span style={{ color: i === segments.length - 1 ? "var(--shell-ink)" : undefined }}>
            {s}
          </span>
        </span>
      ))}
    </nav>
  );
}
