// Bridge between the sandboxed renderer and the main process. Only these calls exist.
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (callback) => {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld('notch', {
  platform: process.platform,
  captureMouse: (capture) => ipcRenderer.send('capture-mouse', capture),
  wantFocus: () => ipcRenderer.send('want-focus'),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSetting: (key, value) => ipcRenderer.send('settings:set', key, value),
  onSettings: on('settings'),

  onStats: on('stats'),
  setDetailedStats: (on) => ipcRenderer.send('stats:detailed', on),
  runSpeedTest: () => ipcRenderer.invoke('speedtest:run'),
  lastSpeedTest: () => ipcRenderer.invoke('speedtest:last'),
  onSpeedTest: on('speedtest'),

  onClaude: on('claude'),
  openClaudeSession: (session) => ipcRenderer.send('claude:open', session),
  openClaudeApp: () => ipcRenderer.send('claude:open-app'),

  clipItems: () => ipcRenderer.invoke('clip:items'),
  onClip: on('clip'),
  copyClip: (id) => ipcRenderer.send('clip:copy', id),
  removeClip: (id) => ipcRenderer.send('clip:remove', id),
  clearClips: () => ipcRenderer.send('clip:clear'),

  onEvent: on('event'),
});
