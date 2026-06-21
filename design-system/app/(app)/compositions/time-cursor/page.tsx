import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Scrubber } from "./scrubber";

// Time cursor — a draggable cursor across a year of plan history. As the cursor
// moves, the preview below shows what the plan looked like on that date.
// Forensic replay, made interactive: useful for parent questions, due-process
// requests, or "what did we actually do?" The slider and the derived snapshot
// are interactive, so they live in a "use client" child.
export default function TimeCursorPage() {
  return (
    <Page>
      <Link
        href="/compositions"
        className="mt-6 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" strokeWidth={1.75} />
        Compositions
      </Link>
      <PageHeader
        eyebrow="Composition · Time cursor"
        title="Drag back through the year."
        description="The plan changes shape over time. Move the cursor to see what was in effect on any past day — the read-only snapshot below follows the date under the handle."
      />
      <PageBody>
        <Scrubber />
      </PageBody>
    </Page>
  );
}
