// Espresso Cover Creator — Electron main process.
// Covers page runs entirely in the window; the video page hands the heavy work to a bundled ffmpeg.
const { app, BrowserWindow, ipcMain, dialog, shell, session } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { run, probe, renderArgs } = require("./ffmpeg");

const APP_DIR = path.join(__dirname, "app");
// ffmpeg is a separate process and cannot read inside app.asar → outros are unpacked (see asarUnpack).
const OUTRO_DIR = APP_DIR.replace("app.asar", "app.asar.unpacked");

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 950, minWidth: 900, minHeight: 650,
    backgroundColor: "#141414", title: "Espresso Cover Creator",
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(APP_DIR, "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
}

app.whenReady().then(() => {
  // Cover PNG downloads go straight to Downloads (like a browser), no dialog per file.
  session.defaultSession.on("will-download", (_e, item) => {
    const dir = app.getPath("downloads");
    const name = item.getFilename();
    let target = path.join(dir, name), n = 1;
    while (fs.existsSync(target)) target = path.join(dir, name.replace(/(\.[^.]+)$/, ` (${n++})$1`));
    item.setSavePath(target);
  });
  createWindow();
});
app.on("window-all-closed", () => app.quit());

ipcMain.handle("probe", async (_e, file) => probe(file));

// One still frame (PNG data URL) for the preview.
ipcMain.handle("frame", async (_e, file, t, w, h) => {
  const { stdout } = await run(["-hide_banner", "-loglevel", "error", "-ss", String(t), "-i", file,
    "-frames:v", "1", "-vf", `scale=${w}:${h}`, "-f", "image2pipe", "-c:v", "png", "-"], { stdout: true });
  return stdout.length ? "data:image/png;base64," + stdout.toString("base64") : null;
});

ipcMain.handle("save-dialog", async (_e, defaultPath) => {
  const r = await dialog.showSaveDialog(win, { defaultPath, filters: [{ name: "MP4", extensions: ["mp4"] }] });
  return r.canceled ? null : r.filePath;
});
ipcMain.handle("open-dialog", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile"],
    filters: [{ name: "Βίντεο", extensions: ["mp4", "mov", "m4v", "mkv", "webm", "mxf", "avi"] }] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle("show-file", (_e, file) => shell.showItemInFolder(file));

let current = null, cancelled = false;
ipcMain.handle("cancel", () => { cancelled = true; try { current && current.kill(); } catch {} });

// tag = { frames: [ArrayBuffer...], fps, start, y }  — PNG strips drawn by the page
ipcMain.handle("render", async (e, { input, output, tag }) => {
  cancelled = false;
  const info = await probe(input);
  const outro = path.join(OUTRO_DIR, info.height >= info.width ? "outro-9x16.mp4" : "outro-16x9.mp4");
  const total = info.duration + (await probe(outro)).duration;

  let tmp = null, tagArg = null;
  if (tag && tag.frames && tag.frames.length) {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "espresso-tag-"));
    tag.frames.forEach((buf, i) => fs.writeFileSync(path.join(tmp, `t${String(i).padStart(4, "0")}.png`), Buffer.from(buf)));
    tagArg = { pattern: path.join(tmp, "t%04d.png"), fps: tag.fps, start: tag.start, y: tag.y };
  }
  const res = await run(renderArgs({ input, info, outro, tag: tagArg, output }), {
    onSpawn: p => { current = p; },
    onStderr: s => {
      const m = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s);
      if (m && total) e.sender.send("progress", Math.min(1, ((+m[1]) * 3600 + (+m[2]) * 60 + (+m[3])) / total));
    }
  });
  current = null;
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  if (cancelled) { try { fs.unlinkSync(output); } catch {} return { ok: false, cancelled: true }; }
  if (res.code !== 0) return { ok: false, error: res.stderr.split("\n").slice(-12).join("\n") };
  return { ok: true, output };
});
