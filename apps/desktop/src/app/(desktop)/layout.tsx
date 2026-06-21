import { Theme } from "@radix-ui/themes";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";

export default function DesktopLayout({ children }: { children: ReactNode }) {
  return (
    <Theme
      accentColor="indigo"
      grayColor="slate"
      radius="medium"
      scaling="100%"
      panelBackground="solid"
    >
      <AppShell>{children}</AppShell>
    </Theme>
  );
}
