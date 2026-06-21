"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RecordTabs } from "@/components/ui/record-tabs";

// OpenMatters — the closable open-records folder-tab bar at the top of the
// workspace. This is a client island because it owns the open-SET in useState
// (clicking a tab navigates; the ✕ removes it from the set) and the RecordTabs
// onClick/onClose variants can't cross the RSC boundary from the async page.
//
// It's the showcase of the closable RecordTabs variant: each inactive tab shows
// a close button; the active tab is raised to the card surface and connects to
// the content below. Switching active navigates to /matters/<id> (server-rendered
// workspace), so the open-set is the only client state — the matter content
// stays a Server Component.
export type OpenMatterTab = { id: string; label: string };

export function OpenMatters({
  initial,
  activeId,
  activeLabel,
}: {
  initial: OpenMatterTab[];
  activeId: string;
  activeLabel: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState<OpenMatterTab[]>(initial);

  // Keep the active matter present in the open-set even when the user navigates
  // to one that wasn't already a tab (a deep link, or a click from the list —
  // the island persists across that client navigation, so initial state alone
  // won't include it). This is React's "adjust state when a prop changes"
  // pattern — a conditional setState DURING render (not an effect), which
  // re-renders immediately with no cascading-effect lint smell.
  const [seenActive, setSeenActive] = React.useState(activeId);
  if (activeId !== seenActive) {
    setSeenActive(activeId);
    if (!open.some((t) => t.id === activeId)) {
      setOpen([...open, { id: activeId, label: activeLabel }]);
    }
  }

  function close(id: string) {
    setOpen((prev) => {
      const next = prev.filter((t) => t.id !== id);
      // Closing the active tab falls back to the neighbor, like a browser.
      if (id === activeId && next.length) {
        const idx = prev.findIndex((t) => t.id === id);
        const fallback = next[Math.min(idx, next.length - 1)];
        router.push(`/matters/${fallback.id}`);
      }
      return next;
    });
  }

  return (
    <RecordTabs
      label="Open"
      tabs={open.map((t) => ({
        id: t.id,
        label: t.label,
        active: t.id === activeId,
        closable: true,
        onClick: () => router.push(`/matters/${t.id}`),
        onClose: () => close(t.id),
      }))}
    />
  );
}
