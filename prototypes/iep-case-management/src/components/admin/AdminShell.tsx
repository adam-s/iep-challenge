import Link from "next/link";
import { ArrowLeftIcon, NetworkIcon } from "lucide-react";
import { VizProvider } from "@/components/viz/VizProvider";
import { VizModal } from "@/components/viz/VizModal";
import { VizTrigger } from "@/components/viz/VizTrigger";
import { AdminSidebarNav } from "./AdminSidebarNav";
import { AdminTopBarSearch } from "./AdminTopBarSearch";

export function AdminShell({
  children,
  actorName,
}: {
  children: React.ReactNode;
  actorName: string;
}) {
  return (
    <VizProvider>
      <div data-admin-shell className="flex min-h-svh bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <aside className="flex w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950 text-zinc-200">
          <div className="flex items-center gap-2 px-4 py-4 border-b border-zinc-800">
            <span className="inline-flex size-7 items-center justify-center rounded-md bg-indigo-600 text-white">
              <NetworkIcon className="size-4" aria-hidden />
            </span>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight">Waypoint Ops</span>
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">Operations</span>
            </div>
          </div>
          <AdminSidebarNav />
          <div className="border-t border-zinc-800 p-3">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            >
              <ArrowLeftIcon className="size-3.5" aria-hidden />
              Back to staff
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-3 text-sm text-zinc-500">
              <span className="font-mono text-[11px] uppercase tracking-wider">/ops</span>
              <AdminTopBarSearch />
            </div>
            <div className="flex items-center gap-3">
              <VizTrigger />
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-900">
                Acting · {actorName}
              </span>
            </div>
          </header>
          <main className="flex-1 overflow-x-auto bg-zinc-50 dark:bg-zinc-950">{children}</main>
        </div>
        <VizModal />
      </div>
    </VizProvider>
  );
}
