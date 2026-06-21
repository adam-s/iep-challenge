const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("app", {
  platform: process.platform,
  createPair: () => ipcRenderer.invoke("create-pair"),
  exportReportPDF: (args) => ipcRenderer.invoke("report:exportPDF", args),
});
