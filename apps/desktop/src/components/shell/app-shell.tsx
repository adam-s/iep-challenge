import { Box, Flex } from "@radix-ui/themes";
import { Bell, Database, Search, Wifi } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Sidebar } from "./sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Flex direction="column" className="h-screen overflow-hidden">
      <TitleBar />
      <Flex direction="row" className="flex-1 min-h-0">
        <Sidebar />
        <Flex direction="column" className="flex-1 min-w-0 h-full">
          <Topbar />
          <Box className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
            {children}
          </Box>
        </Flex>
      </Flex>
    </Flex>
  );
}

function TitleBar() {
  const style: CSSProperties & { WebkitAppRegion?: string } = {
    height: 28,
    background: "var(--color-surface)",
    borderBottom: "1px solid var(--color-hairline)",
    WebkitAppRegion: "drag",
  };
  return <div className="shrink-0" style={style} />;
}

function Topbar() {
  return (
    <header
      className="flex h-14 shrink-0 items-center gap-3 px-4 md:px-6"
      style={{
        borderBottom: "1px solid var(--color-hairline)",
        background: "var(--color-surface)",
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          aria-label="Search"
          className="hidden md:inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs"
          style={{
            borderColor: "var(--color-hairline)",
            color: "var(--color-muted)",
            background: "var(--color-surface)",
          }}
        >
          <Search size={13} strokeWidth={1.75} />
          <span>Search students, goals…</span>
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <TopbarIcon ariaLabel="Connection status" tooltip="Local · synced">
          <Wifi size={16} strokeWidth={1.75} />
        </TopbarIcon>
        <TopbarIcon ariaLabel="Local data" tooltip="SQLite · this device">
          <Database size={16} strokeWidth={1.75} />
        </TopbarIcon>
        <TopbarIcon ariaLabel="Notifications">
          <Bell size={16} strokeWidth={1.75} />
        </TopbarIcon>
      </div>
    </header>
  );
}

function TopbarIcon({
  children,
  ariaLabel,
  tooltip,
}: {
  children: ReactNode;
  ariaLabel: string;
  tooltip?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={tooltip ?? ariaLabel}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md"
      style={{ color: "var(--color-muted)", background: "transparent" }}
    >
      {children}
    </button>
  );
}
