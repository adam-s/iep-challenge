import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { PersonaSwitcher } from "@/components/persona-switcher";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getViewerPersona } from "@/lib/viewer";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const persona = await getViewerPersona();
  return (
    <TooltipProvider delayDuration={0}>
    <SidebarProvider>
      <AppSidebar persona={persona} />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mr-1 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-auto"
          />
          <button
            type="button"
            className="hidden min-w-0 max-w-sm flex-1 items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-body text-muted-foreground md:flex"
          >
            <Search className="size-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Search students, forms, threads…</span>
            <span className="ml-auto font-mono text-micro">⌘K</span>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <span className="hidden text-label text-muted-foreground md:inline">
              Lincoln Elementary · 2025–26
            </span>
            <PersonaSwitcher active={persona} />
          </div>
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
    </TooltipProvider>
  );
}
