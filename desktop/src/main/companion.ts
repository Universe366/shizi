import { BrowserWindow, screen, type WebContents } from 'electron';
import { loadSettings, saveSettings } from './settings';
import { closePetWindow, openPetWindow } from './petWindow';
import path from 'node:path';

let companion: BrowserWindow | null = null;
let restoreMain: (() => void) | null = null;
let onClosed: (() => void) | null = null;

export function setCompanionClosedHandler(fn: () => void): void {
  onClosed = fn;
}

export function setCompanionRestore(fn: () => void): void {
  restoreMain = fn;
}

export function getCompanionWindow(): BrowserWindow | null {
  return companion && !companion.isDestroyed() ? companion : null;
}

export function closeCompanionWindow(sender: WebContents): void {
  BrowserWindow.fromWebContents(sender)?.close();
}

export function restoreFromCompanion(sender: WebContents): void {
  restoreMain?.();
  BrowserWindow.fromWebContents(sender)?.close();
}

export function openCompanionWindow(): void {
  if (companion && !companion.isDestroyed()) {
    companion.show();
    companion.focus();
    return;
  }
  // 随身窗口打开时收起独立桌宠，避免两个悬浮物同时存在。
  closePetWindow();
  const area = screen.getPrimaryDisplay().workArea;
  const saved = loadSettings().general.companionBounds;
  const width = Math.max(320, Math.min(900, saved?.width || 420));
  const height = Math.max(360, Math.min(1000, saved?.height || 620));
  const x = saved
    ? Math.min(Math.max(saved.x, area.x), area.x + area.width - width)
    : area.x + area.width - width - 24;
  const y = saved
    ? Math.min(Math.max(saved.y, area.y), area.y + area.height - height)
    : area.y + Math.round((area.height - height) / 2);
  companion = new BrowserWindow({
    width,
    height,
    minWidth: 320,
    minHeight: 360,
    x,
    y,
    frame: false,
    resizable: true,
    show: false,
    backgroundColor: '#14151a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  });
  companion.on('close', () => {
    if (!companion || companion.isDestroyed()) return;
    const settings = loadSettings();
    settings.general.companionBounds = companion.getBounds();
    saveSettings(settings);
  });
  companion.on('closed', () => {
    companion = null;
    onClosed?.();
    if (loadSettings().general.petEnabled) openPetWindow(false);
  });
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) void companion.loadURL(`${devUrl}?window=companion`);
  else void companion.loadFile(path.join(__dirname, '../renderer/index.html'), { query: { window: 'companion' } });
  companion.once('ready-to-show', () => companion?.show());
}
