const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('fxDesktop', {
  isElectron: true,
  openExternal: (url) => ipcRenderer.invoke('fx:open-external', url),
  setFullScreen: (enabled) => ipcRenderer.invoke('fx:set-fullscreen', enabled),
  getFullScreen: () => ipcRenderer.invoke('fx:get-fullscreen'),
  getDeviceInfo: () => ipcRenderer.invoke('fx:get-device-info'),
  clearCache: () => ipcRenderer.invoke('fx:clear-cache'),
  onFullScreenChanged: (callback) => {
    const listener = (_event, isFs) => callback(Boolean(isFs));
    ipcRenderer.on('fx:fullscreen-changed', listener);
    return () => ipcRenderer.removeListener('fx:fullscreen-changed', listener);
  },
});
