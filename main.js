const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

const DEFAULT_SETTINGS = {
  interval: 60,
  remindDuration: 5,
  enabled: true,
  autoLaunch: false,
  soundOn: true
};

let settings = { ...DEFAULT_SETTINGS };
let settingsWindow = null;
let reminderWindow = null;
let tray = null;
let timerHandle = null;
let secondsLeft = 0;
let isPaused = false;

function getSettingsPath() {
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'settings.json');
  }
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf-8');
    settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    settings = { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try {
    fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf-8');
  } catch (e) {
    console.error('保存设置失败:', e);
  }
}

function getIconPath() {
  return path.join(__dirname, 'icon.ico');
}

function createTray() {
  const icon = nativeImage.createFromPath(getIconPath());
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('久坐提醒');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', () => showSettingsWindow());
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: '打开设置', click: () => showSettingsWindow() },
    {
      label: isPaused ? '恢复提醒' : '暂停提醒',
      click: () => {
        isPaused = !isPaused;
        if (!isPaused) resetTimer();
        tray.setContextMenu(buildTrayMenu());
        if (settingsWindow) settingsWindow.webContents.send('state-changed', getState());
      }
    },
    { label: '测试提醒', click: () => startReminder() },
    { type: 'separator' },
    { label: '退出', click: () => { app.isQuiting = true; app.quit(); } }
  ]);
}

function getState() {
  return { ...settings, isPaused, secondsLeft };
}

function createSettingsWindow() {
  if (settingsWindow) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 460,
    height: 620,
    resizable: false,
    maximizable: false,
    title: '久坐提醒',
    autoHideMenuBar: true,
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  settingsWindow.setMenu(null);
  settingsWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  settingsWindow.on('closed', () => { settingsWindow = null; });
}

function showSettingsWindow() {
  if (!settingsWindow) createSettingsWindow();
  settingsWindow.show();
  settingsWindow.focus();
}

function resetTimer() {
  if (timerHandle) clearInterval(timerHandle);
  secondsLeft = settings.interval * 60;
  if (settings.enabled && !isPaused) {
    timerHandle = setInterval(tick, 1000);
  }
  broadcastState();
}

function tick() {
  secondsLeft--;
  if (secondsLeft <= 0) {
    if (timerHandle) clearInterval(timerHandle);
    timerHandle = null;
    startReminder();
  } else {
    broadcastState();
  }
}

let pendingRemind = null;

function startReminder() {
  pendingRemind = { duration: settings.remindDuration * 60, soundOn: settings.soundOn };
  if (!reminderWindow) createReminderWindow();
  reminderWindow.show();
  reminderWindow.moveTop();
}

function createReminderWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  const w = 600;
  const h = 180;
  const x = Math.round(workArea.x + (workArea.width - w) / 2);
  const y = Math.round(workArea.y + 24);
  reminderWindow = new BrowserWindow({
    width: w,
    height: h,
    x,
    y,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  reminderWindow.setAlwaysOnTop(true, 'screen-saver');
  reminderWindow.loadFile(path.join(__dirname, 'renderer', 'reminder.html'));
  reminderWindow.once('ready-to-show', () => {
    try {
      reminderWindow.setShape([{ x: 8, y: 12, width: w - 16, height: 130 }]);
    } catch (e) {}
  });
  reminderWindow.on('closed', () => { reminderWindow = null; pendingRemind = null; });
}

function broadcastState() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('state-changed', getState());
  }
}

ipcMain.handle('get-state', () => getState());

ipcMain.handle('save-settings', (_e, newSettings) => {
  settings = { ...DEFAULT_SETTINGS, ...newSettings };
  saveSettings();
  if (settings.autoLaunch) {
    app.setLoginItemSettings({ openAtLogin: true, path: process.execPath });
  } else {
    app.setLoginItemSettings({ openAtLogin: false });
  }
  resetTimer();
  return getState();
});

ipcMain.handle('reset-timer', () => {
  resetTimer();
  return getState();
});

ipcMain.handle('trigger-reminder', () => {
  startReminder();
  return getState();
});

ipcMain.handle('get-remind', () => pendingRemind);

ipcMain.handle('got-up', () => {
  if (reminderWindow) reminderWindow.close();
  resetTimer();
  return getState();
});

ipcMain.handle('snooze', () => {
  if (reminderWindow) reminderWindow.close();
  if (timerHandle) clearInterval(timerHandle);
  secondsLeft = 5 * 60;
  timerHandle = setInterval(tick, 1000);
  return getState();
});

app.setAppUserModelId('com.sitreminder.app');

app.whenReady().then(() => {
  loadSettings();
  if (settings.autoLaunch) {
    app.setLoginItemSettings({ openAtLogin: true, path: process.execPath });
  }
  app.on('second-instance', () => showSettingsWindow());
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  createTray();
  createSettingsWindow();
  resetTimer();
});

app.on('window-all-closed', (e) => {
  // 保持托盘运行，不退出
});

app.on('before-quit', () => {
  app.isQuiting = true;
  if (timerHandle) clearInterval(timerHandle);
});
