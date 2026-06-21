"use client";

// Capture page — in-the-moment teacher logging surface.
//
// Lives inside the (dashboard) route group so it shares the unified
// <Shell> (sidebar + header) with the rest of the app. URL stays at /
// (route groups don't affect paths). On mobile the sidebar collapses
// to a hamburger; the capture three-column layout dominates the
// viewport like before.
//
// All state lives in useCaptureView(); the three columns (Capture /
// Inspector / Reference) consume the same view object so they stay in
// sync during updates by construction.

import { CaptureColumn } from "@/components/capture/capture-column";
import { useCaptureView } from "@/components/capture/use-capture-view";
import { InspectorColumn } from "@/components/dev-panel/inspector-column";
import { ReferenceColumn } from "@/components/dev-panel/reference-column";

export default function Page() {
  const { view, actions } = useCaptureView();

  return (
    // flex-1 (not min-h-screen) so we fill the SidebarInset's main
    // area without spilling past the AppHeader.
    <main className="flex flex-1">
      <CaptureColumn view={view} actions={actions} />
      <section className="flex-1 grid grid-cols-1 gap-4 bg-muted/40 p-4 lg:grid-cols-2">
        <InspectorColumn view={view} />
        <ReferenceColumn view={view} />
      </section>
    </main>
  );
}
