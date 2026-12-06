import { BrowserWindow, WebContentsView, screen, session, type WebContents } from 'electron';
import { loadSettings, saveSettings } from './settings';
import { applyPageDarkMode } from './pageTheme';
import path from 'node:path';

let companion: BrowserWindow | null = null;
let restoreMain: (() => void) | null = null;
let webView: WebContentsView | null = null;
const WEB_TOP = 122;

function webBounds(win: BrowserWindow) {
  const [width, height] = win.getContentSize();
  return { x: 0, y: WEB_TOP, width, height: Math.max(0, height - WEB_TOP) };
}

function ensureWebView(win: BrowserWindow): WebContentsView {
  if (!webView || webView.webContents.isDestroyed()) {
    webView = new WebContentsView({
      webPreferences: {
        session: session.fromPartition('persist:sidebar-web'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false
      }
    });
  }
  win.contentView.addChildView(webView);
  webView.setBounds(webBounds(win));
  webView.setVisible(true);
  if (!webView.webContents.listenerCount('did-navigate')) {
    const sync = () => {
      const target = getCompanionWindow();
      if (!target || !webView || webView.webContents.isDestroyed()) return;
      target.webContents.send('companion:web-state', {
        url: webView.webContents.getURL(),
        title: webView.webContents.getTitle(),
        loading: webView.webContents.isLoading()
      });
    };
    webView.webContents.on('did-navigate', sync);
    webView.webContents.on('did-navigate-in-page', sync);
    webView.webContents.on('did-start-loading', sync);
    webView.webContents.on('did-stop-loading', sync);
    webView.webContents.on('page-title-updated', sync);
    webView.webContents.on('did-finish-load', () => {
      if (webView && !webView.webContents.isDestroyed()) void applyPageDarkMode(webView.webContents);
    });
  }
  return webView;
}

export function companionWebOpen(url: string): void {
  const win = getCompanionWindow();
  if (!win) return;
  const view = ensureWebView(win);
  void view.webContents.loadURL(url).catch(() => undefined);
}

export function companionWebNavigate(action: 'back' | 'forward' | 'reload' | 'close'): void {
  if (action === 'close') {
    companionWebClose();
    return;
  }
  const wc = webView?.webContents;
  if (!wc || wc.isDestroyed()) return;
  if (action === 'reload') wc.reload();
  else if (action === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
  else if (action === 'forward' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
}

export function setCompanionAlwaysOnTop(enabled: boolean): boolean {
  const win = getCompanionWindow();
  if (!win) return false;
  win.setAlwaysOnTop(enabled, 'floating');
  return win.isAlwaysOnTop();
}

export function companionAlwaysOnTop(): boolean {
  return Boolean(getCompanionWindow()?.isAlwaysOnTop());
}

export function companionWebZoom(action: 'in' | 'out' | 'reset'): number {
  const wc = webView?.webContents;
  if (!wc || wc.isDestroyed()) return 1;
  let zoom = wc.getZoomFactor();
  if (action === 'reset') zoom = 1;
  else zoom = Math.min(2, Math.max(0.5, Math.round((zoom + (action === 'in' ? 0.1 : -0.1)) * 10) / 10));
  wc.setZoomFactor(zoom);
  return zoom;
}

export function companionWebZoomFactor(): number {
  const wc = webView?.webContents;
  return wc && !wc.isDestroyed() ? wc.getZoomFactor() : 1;
}

export function companionWebClose(): void {
  const win = getCompanionWindow();
  if (webView) {
    try {
      win?.contentView.removeChildView(webView);
    } catch {
      // ignore
    }
    try {
      webView.webContents.close();
    } catch {
      // ignore
    }
    webView = null;
  }
}

export function companionWebResize(): void {
  const win = getCompanionWindow();
  if (win && webView) webView.setBounds(webBounds(win));
}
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
  companion.on('resize', () => companionWebResize());
  companion.on('closed', () => {
    companionWebClose();
    companion = null;
    onClosed?.();
  });
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) void companion.loadURL(`${devUrl}?window=companion`);
  else void companion.loadFile(path.join(__dirname, '../renderer/index.html'), { query: { window: 'companion' } });
  companion.once('ready-to-show', () => companion?.show());
}
