// Desktop shell: runs Stacked's local server inside the app and shows it in a window.
// Everything stays on this computer; the library is saved in the app's own storage.
const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// A fixed address keeps the saved library in the same place every launch.
const HOST = "127.0.0.1";
const PORT = 47821;
const ORIGIN = `http://${HOST}:${PORT}`;

const serverEntry = app.isPackaged
  ? path.join(process.resourcesPath, "output", "server", "index.mjs")
  : path.join(__dirname, "..", ".output", "server", "index.mjs");

let win = null;

function ping() {
  return new Promise((resolve) => {
    const req = http.get(`${ORIGIN}/`, (res) => {
      res.resume();
      resolve(true);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function startServer() {
  if (await ping()) throw new Error(`Port ${PORT} is already in use by another program.`);
  process.env.NITRO_PORT = String(PORT);
  process.env.NITRO_HOST = HOST;
  process.env.PORT = String(PORT);
  process.env.HOST = HOST;
  await import(pathToFileURL(serverEntry).href);
  for (let i = 0; i < 60; i++) {
    if (await ping()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("The local server didn't start.");
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 600,
    title: "Stacked",
    backgroundColor: "#12081a",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  // Links to other sites open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(ORIGIN)) {
      e.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });
  win.loadURL(`${ORIGIN}/shelf`);
  win.on("closed", () => {
    win = null;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate()));
    try {
      await startServer();
    } catch (e) {
      dialog.showErrorBox("Stacked couldn't start", String(e && e.message ? e.message : e));
      app.quit();
      return;
    }
    createWindow();
    app.on("activate", () => {
      if (!win) createWindow();
    });
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}

function menuTemplate() {
  const mac = process.platform === "darwin";
  return [
    ...(mac ? [{ role: "appMenu" }] : []),
    { role: "editMenu" },
    { role: "viewMenu" },
    { role: "windowMenu" },
  ];
}
