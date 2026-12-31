const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('fxDesktop', {
  isElectron: true,
  openExternal: (url) => ipcRenderer.invoke('fx:open-external', url),
  setFullScreen: (enabled) => ipcRenderer.invoke('fx:set-fullscreen', enabled),
  getFullScreen: () => ipcRenderer.invoke('fx:get-fullscreen'),
  getDeviceInfo: () => ipcRenderer.invoke('fx:get-device-info'),
  clearCache: () => ipcRenderer.invoke('fx:clear-cache'),
  offlineList: () => ipcRenderer.invoke('fx:offline-list'),
  offlineStart: (payload) => ipcRenderer.invoke('fx:offline-start', payload),
  offlineCancel: (mediaKey) => ipcRenderer.invoke('fx:offline-cancel', mediaKey),
  offlineRemove: (mediaKey) => ipcRenderer.invoke('fx:offline-remove', mediaKey),
  offlineGetPlaybackUrl: (mediaKey) => ipcRenderer.invoke('fx:offline-get-playback-url', mediaKey),
  onOfflineProgress: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('fx:offline-progress', listener);
    return () => ipcRenderer.removeListener('fx:offline-progress', listener);
  },
  onFullScreenChanged: (callback) => {
    const listener = (_event, isFs) => callback(Boolean(isFs));
    ipcRenderer.on('fx:fullscreen-changed', listener);
    return () => ipcRenderer.removeListener('fx:fullscreen-changed', listener);
  },
});
