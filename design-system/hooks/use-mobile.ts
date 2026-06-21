import * as React from "react"

// One compact breakpoint for the whole responsive shell. Below lg the layout is
// "compact": the sidebar is off-canvas (a hamburger), the Panes collapse to one
// column, and master-detail opens in a sliding drawer. At lg+ the full desktop
// shell shows. Keeping the sidebar, the panes, and the drawer on the SAME
// threshold is what makes tablet behave — they used to disagree (sidebar at
// 768, panes/drawer at 1024), which left the sidebar pinned open at tablet and
// crushed the content.
const COMPACT_BREAKPOINT = 1024
const QUERY = `(max-width: ${COMPACT_BREAKPOINT - 1}px)`

// Subscribe to the media query as an external store — the canonical way to read
// a browser API in React (no setState-in-effect, SSR-safe via the server
// snapshot, no tearing during hydration).
function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

// useIsMobile — true below the compact breakpoint (named for the shadcn sidebar
// convention; "compact" is the accurate sense). Reused by the detail drawer.
export function useIsMobile(): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches, // client snapshot
    () => false, // server snapshot — desktop-first, so SSR matches first paint
  )
}
