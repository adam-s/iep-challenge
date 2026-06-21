import type { ReactNode } from "react";

// Auth group layout — deliberately NOT the (app) shell: no sidebar, no topbar.
// These screens predate any session, so centering a card in the viewport is the
// right move (this is a layout choice, not a Page — the never-center-a-Page rule
// applies inside the app shell, not here). The root layout already provides
// html/body/fonts and the near-white canvas; this just fills the height and
// lets each screen lay itself out.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-1 flex-col bg-background text-foreground">
      {children}
    </main>
  );
}
