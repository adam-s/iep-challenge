import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FocusCanvas } from "./focus-canvas";
import { SectionLabel } from "@/components/ui/section";

// Focus mode — a single task on a calm canvas with the chrome stripped back.
// The pavilion at the end of the path: one column, one job. Here it's live
// note-taking during an annual-review meeting. The recording timer and the
// notes field are interactive, so the canvas is a "use client" child. This is
// NOT a <Page> — focus mode deliberately fills the area below the topbar.
export default function FocusModePage() {
  return (
    <div className="min-h-[calc(100svh-var(--topbar-h))] bg-surface-sunk">
      <div className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
        <Link
          href="/compositions"
          className="inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} />
          Exit focus
        </Link>
        <SectionLabel>
          Composition · Focus mode
        </SectionLabel>
      </div>
      <FocusCanvas />
    </div>
  );
}
