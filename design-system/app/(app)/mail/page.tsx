import {
  Archive,
  FileEdit,
  Inbox,
  Send,
  Star,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { Panes, Pane } from "@/components/layout";
import { cn } from "@/lib/utils";
import { canPerform } from "@/lib/personas";
import { getViewerPersona } from "@/lib/viewer";
import { labelDot, mailFolders, mailLabels, type MailFolder } from "@/lib/sample/mail";
import { ComposeButton, MailClient, NoComposeHint } from "./mail-client";
import { SectionLabel } from "@/components/ui/section";

const folderIcon: Record<MailFolder, LucideIcon> = {
  Inbox,
  Starred: Star,
  Sent: Send,
  Drafts: FileEdit,
  Trash: Trash2,
  Archived: Archive,
};

// /mail — an inbox with thread grouping, unread/read-state, and a multi-mode
// composer. The page is an async Server Component: it reads the viewer, gates
// the compose verb (plan.message), and hands the live read-state + thread list
// to a "use client" island (selection, mark-read-on-open, and the FormDialog
// composer all need state, so they can't live on the server surface).
export default async function MailPage() {
  const persona = await getViewerPersona();
  const canMessage = canPerform(persona, "plan.message");

  return (
    <Panes cols="lg:grid-cols-[220px_360px_minmax(0,1fr)]">
      {/* Folder + label rail — static, server-rendered. */}
      <Pane border className="hidden bg-card px-3 py-4 lg:flex">
        {canMessage ? <ComposeButton className="mb-4 w-full" /> : null}
        <SidebarLabel>Folders</SidebarLabel>
        <ul className="mb-4 flex flex-col gap-px">
          {mailFolders.map((f) => {
            const Icon = folderIcon[f.name];
            const active = f.name === "Inbox";
            return (
              <li key={f.name}>
                <span
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-body text-foreground",
                    active && "bg-muted",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="size-3.5" strokeWidth={1.75} />
                    {f.name}
                  </span>
                  {f.count > 0 ? (
                    <span
                      className={cn(
                        "rounded px-1.5 font-mono text-micro",
                        active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {f.count}
                    </span>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
        <SidebarLabel>Labels</SidebarLabel>
        <ul className="flex flex-col gap-px">
          {mailLabels.map((l) => (
            <li key={l}>
              <span className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-body text-foreground">
                <span aria-hidden className={cn("size-2 rounded-full", labelDot[l])} />
                {l}
              </span>
            </li>
          ))}
        </ul>
        {!canMessage ? <NoComposeHint /> : null}
      </Pane>

      {/* List + reader — the interactive island (read-state, thread grouping,
          mark-read-on-open, the multi-mode composer). Its list pane + reader
          pane fill the two right columns of the Panes grid; the sidebar above
          is the first. */}
      <MailClient canMessage={canMessage} />
    </Panes>
  );
}

function SidebarLabel({ children }: { children: React.ReactNode }) {
  return (
    <SectionLabel className="mb-2 px-2">
      {children}
    </SectionLabel>
  );
}
