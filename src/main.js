// notchwin: main process.
//
// One transparent, always-on-top window sits at the top centre of the primary screen.
// Only the black "notch" inside it takes the mouse; everywhere else clicks fall through
// to the apps underneath (setIgnoreMouseEvents with forward: true, toggled by the renderer).

const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, shell, powerMonitor } = require('electron');
const path = require('path');

const settings = require('./services/settings');
const stats = require('./services/stats');
const claude = require('./services/claude');
const speedtest = require('./services/speedtest');
const clipboardHistory = require('./services/clipboard');

// The window is as large as the open notch (plus room for its shadow); the closed notch is
// a small pill at its top centre.
const WINDOW_WIDTH = 720;
const WINDOW_HEIGHT = 260;

let win = null;
let tray = null;

// A stray error in a background service must never pop a blocking dialog over the desktop.
process.on('uncaughtException', (err) => console.error('[notchwin]', err));
process.on('unhandledRejection', (err) => console.error('[notchwin]', err));

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

function createWindow() {
  const display = screen.getPrimaryDisplay();
  const { x, width } = display.bounds;

  win = new BrowserWindow({
    x: Math.round(x + (width - WINDOW_WIDTH) / 2),
    y: display.bounds.y,
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  win.setIgnoreMouseEvents(true, { forward: true });
  if (process.env.NOTCHWIN_SCREENSHOTS) {
    win.webContents.on('console-message', (e) => console.log(`[renderer] ${e.level}: ${e.message}`));
  }
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  // Show right away (inactive): a hidden window may not render, which delays the first frame.
  win.showInactive();

  // Keep it centred when displays change.
  const recentre = () => {
    if (!win || win.isDestroyed()) return;
    const d = screen.getPrimaryDisplay();
    win.setBounds({
      x: Math.round(d.bounds.x + (d.bounds.width - WINDOW_WIDTH) / 2),
      y: d.bounds.y,
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
    });
  };
  screen.on('display-metrics-changed', recentre);
  screen.on('display-added', recentre);
  screen.on('display-removed', recentre);
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function trayIcon() {
  const image = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'));
  return image.isEmpty() ? nativeImage.createEmpty() : image.resize({ width: 16, height: 16 });
}

function buildTrayMenu() {
  const s = settings.get();
  const toggle = (key, label) => ({
    label,
    type: 'checkbox',
    checked: !!s[key],
    click: (item) => {
      settings.set(key, item.checked);
      send('settings', settings.get());
      buildTrayMenu();
    },
  });
  const menu = Menu.buildFromTemplate([
    { label: 'notchwin', enabled: false },
    { type: 'separator' },
    toggle('showMascot', 'Mascot'),
    toggle('mascotSound', 'Mascot sounds'),
    { type: 'separator' },
    toggle('showStats', 'Stats tab'),
    toggle('showClaude', 'Claude tab'),
    toggle('showFocus', 'Focus tab (Pomodoro)'),
    toggle('showGame', 'Play tab (Claude Run)'),
    toggle('showClip', 'Clip tab (clipboard + to-do)'),
    { type: 'separator' },
    {
      label: 'Start with Windows',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    },
    { label: 'Quit notchwin', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

function registerIpc() {
  // Renderer tells us whether the mouse is over the notch: only then take clicks.
  ipcMain.on('capture-mouse', (_e, capture) => {
    if (!win || win.isDestroyed()) return;
    win.setIgnoreMouseEvents(!capture, { forward: true });
    if (!capture && win.isFocused()) win.blur();
  });

  // Typing (to-do field, game) needs keyboard focus.
  ipcMain.on('want-focus', () => {
    if (win && !win.isDestroyed()) win.focus();
  });

  ipcMain.handle('settings:get', () => settings.get());
  ipcMain.on('settings:set', (_e, key, value) => {
    settings.set(key, value);
    send('settings', settings.get());
    if (tray) buildTrayMenu();
  });

  ipcMain.on('stats:detailed', (_e, on) => stats.setDetailed(on));
  ipcMain.handle('speedtest:run', () => speedtest.run((p) => send('speedtest', p)));
  ipcMain.handle('speedtest:last', () => (process.env.NOTCHWIN_SCREENSHOTS ? require('./dev/screenshots').demo.speed : speedtest.last()));

  ipcMain.on('claude:open', (_e, session) => claude.open(session, shell));
  ipcMain.on('claude:open-app', () => claude.openApp(shell));

  ipcMain.on('clip:copy', (_e, id) => clipboardHistory.copy(id));
  ipcMain.on('clip:remove', (_e, id) => clipboardHistory.remove(id));
  ipcMain.on('clip:clear', () => clipboardHistory.clear());
  ipcMain.handle('clip:items', () => (process.env.NOTCHWIN_SCREENSHOTS ? require('./dev/screenshots').demo.clips : clipboardHistory.items()));
}

app.whenReady().then(() => {
  settings.load(app.getPath('userData'));
  createWindow();
  registerIpc();

  tray = new Tray(trayIcon());
  tray.setToolTip('notchwin');
  buildTrayMenu();

  // Development aid: NOTCHWIN_SCREENSHOTS=<folder> feeds sample data (no real files are read)
  // and saves the README screenshots, then quits. See src/dev/screenshots.js.
  if (process.env.NOTCHWIN_SCREENSHOTS) {
    require('./dev/screenshots').run({ app, win, send, dir: process.env.NOTCHWIN_SCREENSHOTS });
    return;
  }

  stats.start((s) => send('stats', s));
  claude.start((s) => send('claude', s));
  speedtest.init(app.getPath('userData'));
  clipboardHistory.start(app.getPath('userData'), (items) => send('clip', items), () => settings.get().showClip);

  // The mascot waves when you come back.
  powerMonitor.on('resume', () => send('event', 'wake'));
  powerMonitor.on('unlock-screen', () => send('event', 'wake'));
  powerMonitor.on('on-ac', () => send('event', 'plugged'));

}).catch((err) => console.error('[main] startup failed', err));

app.on('second-instance', () => {
  if (win) win.showInactive();
});

app.on('window-all-closed', () => app.quit());
