/**
 * Export a print route as a PDF via Electron's webContents.printToPDF.
 *
 * The renderer calls `window.app.exportReportPDF({ templateId, params,
 * suggestedName })`. We pool one hidden BrowserWindow per session
 * (spin-up is ~800ms; reusing keeps batch renders cheap), wait for
 * the print route to flag itself ready (fonts loaded + chart laid
 * out via `window.__PRINT_READY`), then write the buffer to whatever
 * path the save dialog returns.
 *
 * Filesystem-safety + path resolution is OWNED HERE — renderer passes
 * raw strings.
 */
const { BrowserWindow, app, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

let printWin = null;

function getPrintWindow() {
  if (printWin && !printWin.isDestroyed()) return printWin;
  printWin = new BrowserWindow({
    show: false,
    width: 850,
    height: 1100,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  printWin.on("closed", () => {
    printWin = null;
  });
  return printWin;
}

function safeBaseName(raw) {
  return String(raw ?? "report").replace(/[^a-zA-Z0-9._-]+/g, "_");
}

function stamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function exportReportPDF({ templateId, params, suggestedName, baseUrl }) {
  if (!templateId) throw new Error("report:exportPDF — missing templateId");

  const downloads = app.getPath("downloads");
  const fileBase = safeBaseName(suggestedName || `report_${templateId}_${stamp()}`);
  const defaultPath = path.join(downloads, `${fileBase}.pdf`);
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: "Save report as PDF",
    defaultPath,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (canceled || !filePath) return { ok: false, canceled: true };

  const url = new URL(
    `${baseUrl}/print/reports/${encodeURIComponent(templateId)}`,
  );
  if (params && typeof params === "object") {
    for (const [k, v] of Object.entries(params)) {
      if (v !== null && v !== undefined) url.searchParams.set(k, String(v));
    }
  }

  const win = getPrintWindow();
  await win.loadURL(url.toString());

  await win.webContents.executeJavaScript(
    `(async () => {
       try { await document.fonts.ready; } catch (_) {}
       const start = Date.now();
       while (!window.__PRINT_READY) {
         if (Date.now() - start > 8000) return false;
         await new Promise(r => setTimeout(r, 50));
       }
       return true;
     })()`,
    true,
  );

  const buf = await win.webContents.printToPDF({
    printBackground: true,
    preferCSSPageSize: true,
    pageSize: "Letter",
    margins: { top: 0.5, right: 0.6, bottom: 0.5, left: 0.6 },
  });

  await fs.promises.writeFile(filePath, buf);
  return { ok: true, path: filePath };
}

module.exports = { exportReportPDF, getPrintWindow };
