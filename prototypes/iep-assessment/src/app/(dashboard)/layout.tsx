// Dashboard route group layout. Wraps every page under /students, /goals,
// /library, /settings with the sidebar Shell. Capture at / sits OUTSIDE
// this group and stays sidebar-less.

import { Shell } from "@/components/shell/Shell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Shell>{children}</Shell>;
}
