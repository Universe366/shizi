import { BrowserWindow, ipcMain, screen, type Rectangle } from 'electron';

export { clampIconY, detectDockEdge, ICON_SIZE } from './edgeDockMath';
import { clampIconY, detectDockEdge, ICON_SIZE, type DockSide } from './edgeDockMath';
export interface EdgeDockOptions {
  win: BrowserWindow;
  iconDataUrl: string;
  enabled: () => boolean;
}

export class EdgeDock {
  private hidden = false;
  private peek = false;
  private savedBounds: Rectangle | null = null;
  private iconWin: BrowserWindow | null = null;
  private side: DockSide = 'left';
  private displayId = 0;
  private moveTimer: NodeJS.Timeout | null = null;
  private peekTimer: NodeJS.Timeout | null = null;
  private readonly iconY = new Map<string, number>();
  private readonly onMoved = () => this.scheduleCheck();

  constructor(private readonly options: EdgeDockOptions) {
    options.win.on('move', this.onMoved);
    options.win.on('moved', this.onMoved);
    options.win.on('closed', () => this.dispose());
    ipcMain.on('edge-dock:hover', this.handleHover);
    ipcMain.on('edge-dock:leave', this.handleLeave);
    ipcMain.on('edge-dock:restore', this.handleRestore);
  }

  private send(event: Electron.IpcMainEvent, channel: string): void {
    if (this.iconWin && !this.iconWin.isDestroyed() && event.sender === this.iconWin.webContents) {
      this.iconWin.webContents.send(channel);
    }
  }

  private readonly handleHover = (event: Electron.IpcMainEvent): void => {
    if (!this.hidden) return;
    this.peek = true;
    const win = this.options.win;
    if (this.savedBounds) win.setBounds(this.savedBounds);
    win.showInactive();
    this.send(event, 'edge-dock:active');
    this.watchCursor();
  };

  private readonly handleLeave = (event: Electron.IpcMainEvent): void => {
    if (!this.peek) return;
    this.send(event, 'edge-dock:idle');
    setTimeout(() => this.maybeRehide(), 250);
  };

  private readonly handleRestore = (): void => {
    this.restore();
  };

  private scheduleCheck(): void {
    if (this.hidden || !this.options.enabled()) return;
    if (this.moveTimer) clearTimeout(this.moveTimer);
    this.moveTimer = setTimeout(() => this.check(), 320);
  }

  private check(): void {
    const win = this.options.win;
    if (win.isDestroyed() || win.isMinimized() || win.isMaximized() || win.isFullScreen()) return;
    if (!win.isVisible()) return;
    const bounds = win.getBounds();
    const display = screen.getDisplayMatching(bounds);
    const side = detectDockEdge(bounds, display.workArea);
    if (!side) return;
    this.hideToEdge(side, display);
  }

  private hideToEdge(side: DockSide, display: Electron.Display): void {
    const win = this.options.win;
    this.savedBounds = win.getBounds();
    this.side = side;
    this.displayId = display.id;
    win.hide();
    this.hidden = true;
    this.peek = false;
    this.showIcon(display, side);
  }

  private iconPosition(display: Electron.Display, side: DockSide): { x: number; y: number } {
    const key = `${display.id}:${side}`;
    const y = clampIconY(
      this.iconY.get(key) ?? display.workArea.y + (display.workArea.height - ICON_SIZE) / 2,
      display.workArea
    );
    this.iconY.set(key, y);
    const x = side === 'left'
      ? display.workArea.x + 2
      : display.workArea.x + display.workArea.width - ICON_SIZE - 2;
    return { x, y };
  }

  private showIcon(display: Electron.Display, side: DockSide): void {
    const { x, y } = this.iconPosition(display, side);
    if (this.iconWin && !this.iconWin.isDestroyed()) {
      this.iconWin.setBounds({ x, y, width: ICON_SIZE, height: ICON_SIZE });
      this.iconWin.showInactive();
      return;
    }
    const icon = new BrowserWindow({
      x,
      y,
      width: ICON_SIZE,
      height: ICON_SIZE,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: true,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      show: false,
      webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false }
    });
    this.iconWin = icon;
    icon.setAlwaysOnTop(true, 'floating');
    icon.loadURL(this.iconHtml()).catch(() => undefined);
    icon.once('ready-to-show', () => icon.showInactive());
    icon.on('moved', () => this.clampIcon(display, side));
    icon.on('closed', () => {
      if (this.iconWin === icon) this.iconWin = null;
    });
  }

  private clampIcon(display: Electron.Display, side: DockSide): void {
    const icon = this.iconWin;
    if (!icon || icon.isDestroyed()) return;
    const [x, y] = icon.getPosition();
    const nextY = clampIconY(y, display.workArea);
    const nextX = side === 'left'
      ? display.workArea.x + 2
      : display.workArea.x + display.workArea.width - ICON_SIZE - 2;
    if (x !== nextX || y !== nextY) icon.setPosition(nextX, nextY);
    this.iconY.set(`${display.id}:${side}`, nextY);
  }

  private watchCursor(): void {
    if (this.peekTimer) clearInterval(this.peekTimer);
    this.peekTimer = setInterval(() => this.maybeRehide(), 220);
  }

  private maybeRehide(): void {
    if (!this.hidden || !this.peek) return;
    const win = this.options.win;
    const icon = this.iconWin;
    const point = screen.getCursorScreenPoint();
    const inWindow = !win.isDestroyed() && win.isVisible() && contains(win.getBounds(), point);
    const inIcon = Boolean(icon && !icon.isDestroyed() && icon.isVisible() && contains(icon.getBounds(), point));
    if (inWindow || inIcon) return;
    this.peek = false;
    if (this.peekTimer) clearInterval(this.peekTimer);
    this.peekTimer = null;
    win.hide();
    this.showIcon(screen.getDisplayMatching(this.savedBounds ?? win.getBounds()), this.side);
  }

  private restore(): void {
    const win = this.options.win;
    if (this.savedBounds) win.setBounds(this.savedBounds);
    win.show();
    win.focus();
    this.hidden = false;
    this.peek = false;
    if (this.peekTimer) clearInterval(this.peekTimer);
    this.peekTimer = null;
    if (this.iconWin && !this.iconWin.isDestroyed()) this.iconWin.destroy();
    this.iconWin = null;
  }

  private iconHtml(): string {
    const html = `<!doctype html><meta charset="utf-8"><style>
      html,body{margin:0;height:100%;background:transparent;overflow:hidden;user-select:none;-webkit-app-region:drag}
      .badge{width:44px;height:44px;border-radius:12px;background:#141416;box-shadow:0 6px 18px rgba(0,0,0,.35);display:grid;place-items:center;transition:transform .15s ease,background .15s ease;border:1px solid rgba(255,255,255,.12)}
      .badge:hover{transform:scale(1.06);background:#1d1f24}
      img{width:26px;height:26px;object-fit:contain;pointer-events:none}
      </style><div class="badge" id="b"><img src="${this.options.iconDataUrl}"></div>
      <script>
        const { ipcRenderer } = require('electron');
        const b = document.getElementById('b');
        b.addEventListener('mouseenter', () => ipcRenderer.send('edge-dock:hover'));
        b.addEventListener('mouseleave', () => ipcRenderer.send('edge-dock:leave'));
        b.addEventListener('click', () => ipcRenderer.send('edge-dock:restore'));
      </script>`;
    return 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
  }

  dispose(): void {
    this.options.win.removeListener('move', this.onMoved);
    this.options.win.removeListener('moved', this.onMoved);
    ipcMain.removeListener('edge-dock:hover', this.handleHover);
    ipcMain.removeListener('edge-dock:leave', this.handleLeave);
    ipcMain.removeListener('edge-dock:restore', this.handleRestore);
    if (this.moveTimer) clearTimeout(this.moveTimer);
    if (this.peekTimer) clearInterval(this.peekTimer);
    if (this.iconWin && !this.iconWin.isDestroyed()) this.iconWin.destroy();
    this.iconWin = null;
  }
}

function contains(bounds: Rectangle, point: { x: number; y: number }): boolean {
  return (
    point.x >= bounds.x && point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y && point.y <= bounds.y + bounds.height
  );
}
