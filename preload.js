const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getState: () => ipcRenderer.invoke('get-state'),
  saveSettings: (s) => ipcRenderer.invoke('save-settings', s),
  resetTimer: () => ipcRenderer.invoke('reset-timer'),
  triggerReminder: () => ipcRenderer.invoke('trigger-reminder'),
  gotUp: () => ipcRenderer.invoke('got-up'),
  snooze: () => ipcRenderer.invoke('snooze'),
  onStateChanged: (cb) => ipcRenderer.on('state-changed', (_e, s) => cb(s)),
  onRemind: (cb) => ipcRenderer.on('remind', (_e, data) => cb(data)),
  getRemind: () => ipcRenderer.invoke('get-remind')
});