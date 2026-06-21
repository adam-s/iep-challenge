"use client";

import { useNavigation, useRealtime } from "@plugin/ui";

// Live inbox island. A message addressed to the viewer publishes on the
// messages.inbox bus topic; the SSE bridge forwards the signal only to the
// recipients, and this refreshes the RSC so the thread list + unread badge
// update without a manual reload. Renders nothing — it is pure behavior.
export function InboxLiveRefresh(): null {
  const navigation = useNavigation();
  useRealtime("messages.inbox", () => navigation.refresh());
  return null;
}
