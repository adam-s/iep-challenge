"use client";

import { useEffect } from "react";

/**
 * Flips `window.__PRINT_READY = true` once fonts are loaded. The
 * Electron main process polls this flag before calling
 * `webContents.printToPDF` so the PDF doesn't render with fallback
 * fonts. No-op outside Electron.
 */
export function PrintReady() {
  useEffect(() => {
    let cancelled = false;
    const flag = () => {
      if (!cancelled) window.__PRINT_READY = true;
    };
    if (document.fonts && "ready" in document.fonts) {
      document.fonts.ready.then(flag).catch(flag);
    } else {
      flag();
    }
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
