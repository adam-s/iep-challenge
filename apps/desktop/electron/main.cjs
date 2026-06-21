const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const relay = require("./relay-client.cjs");
const reportExport = require("./report-export.cjs");

const isDev = !app.isPackaged;
const userDataDir = isDev
  ? path.join(__dirname, "..", "data")
  : app.getPath("userData");
const dbPath = path.join(userDataDir, "app.db");
process.env.IEP_DB_PATH = dbPath;

const DEV_URL = process.env.ELECTRON_START_URL || "http://localhost:3030";
// Where the phone client is reachable from a phone. Override with the
// MacBook's LAN IP, hotspot IP, or a cloudflared URL.
const WEB_BASE_URL = process.env.IEP_WEB_URL || "http://localhost:5173/m";
// Where the phone client connects to the relay. Same caveats.
const RELAY_PUBLIC_URL =
  process.env.IEP_RELAY_PUBLIC_URL || "ws://localhost:8787";

let relayHandle = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    titleBarStyle: "hiddenInset",
    backgroundColor: "#fcfcfd",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  win.loadURL(DEV_URL);

  if (isDev) win.webContents.openDevTools({ mode: "detach" });
}

app.whenReady().then(async () => {
  relayHandle = await relay.start({
    userDataDir,
    onStatus: (s) => console.log("[relay]", s),
  });

  ipcMain.handle("create-pair", async () => {
    if (!relayHandle) throw new Error("relay client not started");
    return relayHandle.createPair({
      webBaseUrl: WEB_BASE_URL,
      relayPublicUrl: RELAY_PUBLIC_URL,
    });
  });

  ipcMain.handle("report:exportPDF", async (_event, args) =>
    reportExport.exportReportPDF({ ...(args ?? {}), baseUrl: DEV_URL }),
  );

  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    relayHandle?.stop();
    app.quit();
  }
});

app.on("before-quit", () => {
  relayHandle?.stop();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
