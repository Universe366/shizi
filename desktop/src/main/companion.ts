import { BrowserWindow, screen, type WebContents } from 'electron';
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
  const area = screen.getPrimaryDisplay().workArea;
  const width = 420;
  const height = 620;
  companion = new BrowserWindow({
    width,
    height,
    minWidth: 320,
    minHeight: 360,
    x: area.x + area.width - width - 24,
    y: area.y + Math.round((area.height - height) / 2),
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
  companion.on('closed', () => {
    companion = null;
    onClosed?.();
  });
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) void companion.loadURL(`${devUrl}?window=companion`);
  else void companion.loadFile(path.join(__dirname, '../renderer/index.html'), { query: { window: 'companion' } });
  companion.once('ready-to-show', () => companion?.show());
}
