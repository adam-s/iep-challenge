import type { ReactNode } from "react";
import "./print.css";

/**
 * Bare print layout — no AppShell, no Radix Theme, no chrome. Just
 * imports the print stylesheet and renders children directly into the
 * body. The Electron main process loads `/print/reports/*` in a hidden
 * BrowserWindow and calls printToPDF on it.
 */
export default function PrintLayout({ children }: { children: ReactNode }) {
  return <div className="report-root">{children}</div>;
}
