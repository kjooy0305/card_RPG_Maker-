// 화면 쪽 코드가 쓸 수 있는 기능만 골라서 내어 준다
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ceDesktop', {
  pickFolder: (title) => ipcRenderer.invoke('pickFolder', title),
  readProject: (dir) => ipcRenderer.invoke('readProject', dir),
  writeProject: (dir, files) => ipcRenderer.invoke('writeProject', dir, files),
  readRuntime: (names) => ipcRenderer.invoke('readRuntime', names),
  aiStatus: () => ipcRenderer.invoke('aiStatus'),
  aiSetKey: (key) => ipcRenderer.invoke('aiSetKey', key),
  aiAsk: (req) => ipcRenderer.invoke('aiAsk', req),
  saveText: (name, text) => ipcRenderer.invoke('saveText', name, text),
  exportExe: (name, html, win) => ipcRenderer.invoke('exportExe', name, html, win),
  setDirty: (v) => ipcRenderer.send('setDirty', v),
  reveal: (p) => ipcRenderer.send('reveal', p)
});
