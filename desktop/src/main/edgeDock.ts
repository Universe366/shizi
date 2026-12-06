import { BrowserWindow, ipcMain, screen, type Rectangle } from 'electron';
import { writeLog } from './log';
import {
  clampIcon,
  detectDockEdge,
  ICON_SIZE,
  revealIcon,
  snapIcon,
  type IconEdge
} from './edgeDockMath';

interface IconPosition { x: number; y: number }

export interface EdgeDockOptions {
  win: BrowserWindow;
  iconDataUrl: string;
  enabled: () => boolean;
  loadIconPosition?: () => IconPosition | null;
  saveIconPosition?: (position: IconPosition) => void;
}

let active: EdgeDock | null = null;

/** 供工具栏按钮调用：把主窗口收成图标。 */
export function dockMainWindow(): void {
  active?.dock();
}

export class EdgeDock {
  private docked = false;
  private peek = false;
  private savedBounds: Rectangle | null = null;
  private iconWin: BrowserWindow | null = null;
  private iconPos: IconPosition = { x: 0, y: 0 };
  private iconEdge: IconEdge = null;
  private moveTimer: NodeJS.Timeout | null = null;
  private peekTimer: NodeJS.Timeout | null = null;
  private dragTimer: NodeJS.Timeout | null = null;
  private dragOffset: { x: number; y: number } | null = null;
  private dragStart: { x: number; y: number } | null = null;
  private dragDistance = 0;
  private readonly onMoved = () => this.scheduleCheck();
  private readonly onShow = () => {
    if (this.docked && !this.peek) this.closeIcon(false);
  };

  constructor(private readonly options: EdgeDockOptions) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    active = this;
    options.win.on('move', this.onMoved);
    options.win.on('moved', this.onMoved);
    options.win.on('show', this.onShow);
    options.win.on('closed', () => this.dispose());
    ipcMain.on('edge-dock:hover', this.handleHover);
    ipcMain.on('edge-dock:leave', this.handleLeave);
    ipcMain.on('edge-dock:restore', this.handleRestore);
    ipcMain.on('edge-dock:pointer-down', this.handlePointerDown);
    ipcMain.on('edge-dock:pointer-up', this.handlePointerUp);
    const saved = options.loadIconPosition?.();
    if (saved) this.iconPos = saved;
  }

  private fromIcon(event: Electron.IpcMainEvent): boolean {
    return Boolean(this.iconWin && !this.iconWin.isDestroyed() && event.sender === this.iconWin.webContents);
  }

  private scheduleCheck(): void {
    if (this.docked || !this.options.enabled()) return;
    if (this.moveTimer) clearTimeout(this.moveTimer);
    this.moveTimer = setTimeout(() => this.check(), 500);
  }

  private check(): void {
    const win = this.options.win;
    if (win.isDestroyed() || win.isMinimized() || win.isMaximized() || win.isFullScreen()) return;
    if (!win.isVisible()) return;
    const bounds = win.getBounds();
    const display = screen.getDisplayMatching(bounds);
    const side = detectDockEdge(bounds, display.workArea);
    if (!side) return;
    this.dock();
  }

  /** 手动或自动收起：隐藏主窗口，显示图标。 */
  dock(): void {
    if (this.docked) return;
    const win = this.options.win;
    this.savedBounds = win.getBounds();
    win.hide();
    this.docked = true;
    this.peek = false;
    const display = screen.getDisplayMatching(this.savedBounds);
    const fallback = {
      x: display.workArea.x + display.workArea.width - ICON_SIZE - 8,
      y: display.workArea.y + 120
    };
    const pos = this.iconPos.x || this.iconPos.y ? this.iconPos : fallback;
    const snapped = snapIcon(pos.x, pos.y, display.workArea);
    this.iconPos = { x: snapped.x, y: snapped.y };
    this.iconEdge = snapped.edge;
    this.showIcon();
  }

  private showIcon(): void {
    if (this.iconWin && !this.iconWin.isDestroyed()) {
      this.iconWin.setBounds({ ...this.boundsForIcon(), width: ICON_SIZE, height: ICON_SIZE });
      this.iconWin.showInactive();
      return;
    }
    const icon = new BrowserWindow({
      ...this.boundsForIcon(),
      width: ICON_SIZE,
      height: ICON_SIZE,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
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
    icon.on('closed', () => {
      if (this.iconWin === icon) this.iconWin = null;
    });
  }

  private boundsForIcon(): { x: number; y: number } {
    const display = screen.getDisplayMatching({
      x: this.iconPos.x,
      y: this.iconPos.y,
      width: ICON_SIZE,
      height: ICON_SIZE
    });
    const snapped = snapIcon(this.iconPos.x, this.iconPos.y, display.workArea);
    return { x: snapped.x, y: snapped.y };
  }

  private readonly handleHover = (event: Electron.IpcMainEvent): void => {
    if (!this.fromIcon(event) || !this.docked || this.dragTimer) return;
    this.peek = true;
    const display = screen.getDisplayMatching({
      x: this.iconPos.x,
      y: this.iconPos.y,
      width: ICON_SIZE,
      height: ICON_SIZE
    });
    const revealed = revealIcon(this.iconPos.x, this.iconPos.y, display.workArea, this.iconEdge);
    this.iconWin?.setPosition(revealed.x, revealed.y);
    const win = this.options.win;
    if (this.savedBounds) win.setBounds(this.savedBounds);
    win.showInactive();
    this.watchCursor();
  };

  private readonly handleLeave = (event: Electron.IpcMainEvent): void => {
    if (!this.fromIcon(event) || !this.peek) return;
    // 预览窗口会覆盖光标所在区域，不能靠“光标是否在窗口内”判断；
    // 移出图标一小段时间后直接收回，点击图标才会保持。
    setTimeout(() => this.hidePreview(), 450);
  };

  private readonly handleRestore = (event: Electron.IpcMainEvent): void => {
    if (!this.fromIcon(event)) return;
    this.restore();
  };

  private readonly handlePointerDown = (event: Electron.IpcMainEvent, point: IconPosition): void => {
    if (!this.fromIcon(event) || !this.iconWin) return;
    const cursor = screen.getCursorScreenPoint();
    this.dragOffset = { x: cursor.x - this.iconPos.x, y: cursor.y - this.iconPos.y };
    this.dragStart = cursor;
    this.dragDistance = 0;
    if (this.dragTimer) clearInterval(this.dragTimer);
    this.dragTimer = setInterval(() => this.dragTick(), 16);
    void point;
  };

  private dragTick(): void {
    if (!this.dragOffset || !this.iconWin) return;
    const cursor = screen.getCursorScreenPoint();
    if (this.dragStart) {
      this.dragDistance = Math.max(
        this.dragDistance,
        Math.abs(cursor.x - this.dragStart.x) + Math.abs(cursor.y - this.dragStart.y)
      );
    }
    const display = screen.getDisplayMatching({
      x: cursor.x,
      y: cursor.y,
      width: 1,
      height: 1
    });
    const next = clampIcon(cursor.x - this.dragOffset.x, cursor.y - this.dragOffset.y, display.workArea);
    this.iconPos = next;
    this.iconWin.setPosition(next.x, next.y);
  }

  private readonly handlePointerUp = (event: Electron.IpcMainEvent): void => {
    if (!this.fromIcon(event)) return;
    if (this.dragTimer) clearInterval(this.dragTimer);
    this.dragTimer = null;
    this.dragOffset = null;
    const moved = this.dragDistance >= 5;
    this.dragStart = null;
    if (!moved) {
      this.restore();
      return;
    }
    const display = screen.getDisplayMatching({
      x: this.iconPos.x,
      y: this.iconPos.y,
      width: ICON_SIZE,
      height: ICON_SIZE
    });
    const snapped = snapIcon(this.iconPos.x, this.iconPos.y, display.workArea);
    this.iconPos = { x: snapped.x, y: snapped.y };
    this.iconEdge = snapped.edge;
    this.iconWin?.setPosition(snapped.x, snapped.y);
    this.options.saveIconPosition?.(this.iconPos);
  };

  private watchCursor(): void {
    if (this.peekTimer) clearInterval(this.peekTimer);
    this.peekTimer = setInterval(() => this.maybeRehide(), 240);
  }

  private maybeRehide(): void {
    if (!this.docked || !this.peek) return;
    const icon = this.iconWin;
    const point = screen.getCursorScreenPoint();
    const inIcon = Boolean(icon && !icon.isDestroyed() && icon.isVisible() && contains(icon.getBounds(), point));
    if (!inIcon) return;
    this.hidePreview();
  }

  /** 收回悬停预览，图标回到贴边位置。 */
  private hidePreview(): void {
    if (!this.docked || !this.peek) return;
    this.peek = false;
    if (this.peekTimer) clearInterval(this.peekTimer);
    this.peekTimer = null;
    this.options.win.hide();
    const display = screen.getDisplayMatching({
      x: this.iconPos.x,
      y: this.iconPos.y,
      width: ICON_SIZE,
      height: ICON_SIZE
    });
    const snapped = snapIcon(this.iconPos.x, this.iconPos.y, display.workArea);
    this.iconPos = { x: snapped.x, y: snapped.y };
    this.iconEdge = snapped.edge;
    this.iconWin?.setPosition(snapped.x, snapped.y);
  }

  private restore(): void {
    if (!this.docked) return;
    const win = this.options.win;
    this.peek = false;
    if (this.savedBounds) win.setBounds(this.savedBounds);
    win.show();
    win.focus();
    this.closeIcon(true);
  }

  private closeIcon(full: boolean): void {
    this.docked = false;
    if (this.peekTimer) clearInterval(this.peekTimer);
    this.peekTimer = null;
    if (this.iconWin && !this.iconWin.isDestroyed()) this.iconWin.destroy();
    this.iconWin = null;
    if (full) writeLog('startup.log', '[dock] restored');
  }

  private iconHtml(): string {
    const html = `<!doctype html><meta charset="utf-8"><style>
      html,body{margin:0;height:100%;background:transparent;overflow:hidden;user-select:none}
      .wrap{position:absolute;inset:0;display:grid;place-items:center}
      .badge{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;
        background:linear-gradient(145deg,#1b1d22,#101114);
        box-shadow:0 4px 12px rgba(0,0,0,.28);transition:transform .12s ease}
      .badge:hover{transform:scale(1.1)}
      img{width:22px;height:22px;object-fit:contain;pointer-events:none}
      </style><div class="wrap"><div class="badge" id="b"><img src="${this.options.iconDataUrl}"></div></div>
      <script>
        const { ipcRenderer } = require('electron');
        const b = document.getElementById('b');
        b.addEventListener('mouseenter', () => ipcRenderer.send('edge-dock:hover'));
        b.addEventListener('mouseleave', () => ipcRenderer.send('edge-dock:leave'));
        b.addEventListener('mousedown', (e) => { e.preventDefault(); ipcRenderer.send('edge-dock:pointer-down', { x: e.screenX, y: e.screenY }); });
        window.addEventListener('mouseup', () => ipcRenderer.send('edge-dock:pointer-up'));
      </script>`;
    return 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
  }

  dispose(): void {
    active = null;
    this.options.win.removeListener('move', this.onMoved);
    this.options.win.removeListener('moved', this.onMoved);
    this.options.win.removeListener('show', this.onShow);
    ipcMain.removeListener('edge-dock:hover', this.handleHover);
    ipcMain.removeListener('edge-dock:leave', this.handleLeave);
    ipcMain.removeListener('edge-dock:restore', this.handleRestore);
    ipcMain.removeListener('edge-dock:pointer-down', this.handlePointerDown);
    ipcMain.removeListener('edge-dock:pointer-up', this.handlePointerUp);
    if (this.moveTimer) clearTimeout(this.moveTimer);
    if (this.peekTimer) clearInterval(this.peekTimer);
    if (this.dragTimer) clearInterval(this.dragTimer);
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
