// Bridge between the pages and the main process (ffmpeg, dialogs).
const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  pathFor: file => webUtils.getPathForFile(file),          // real path of a dropped/picked File
  probe: file => ipcRenderer.invoke("probe", file),
  frame: (file, t, w, h) => ipcRenderer.invoke("frame", file, t, w, h),
  openDialog: () => ipcRenderer.invoke("open-dialog"),
  saveDialog: p => ipcRenderer.invoke("save-dialog", p),
  render: opts => ipcRenderer.invoke("render", opts),
  cancel: () => ipcRenderer.invoke("cancel"),
  showFile: p => ipcRenderer.invoke("show-file", p),
  onProgress: cb => ipcRenderer.on("progress", (_e, v) => cb(v))
});
