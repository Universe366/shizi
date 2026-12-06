import { ipcMain } from 'electron';
import type { Result } from '../../shared/types';
import { loadSettings } from '../settings';
import type { SidebarWebManager } from '../sidebarWeb';
import {
  closeCompanionWindow,
  getCompanionWindow,
  restoreFromCompanion,
  setCompanionClosedHandler
} from '../companion';

const ok = <T,>(data: T): Result<T> => ({ ok: true, data });
const fail = (error: unknown): Result<boolean> => ({
  ok: false,
  error: (error as Error)?.message || String(error)
});

let resizeHandler: (() => void) | null = null;

export function registerCompanionIpc(sidebarWeb: SidebarWebManager): void {
  ipcMain.handle('companion:close', (event) => {
    closeCompanionWindow(event.sender);
    return ok(true);
  });

  ipcMain.handle('companion:restore-main', (event) => {
    sidebarWeb.hideExternal();
    restoreFromCompanion(event.sender);
    return ok(true);
  });

  const webBounds = () => {
    const win = getCompanionWindow();
    if (!win) return null;
    const [width, height] = win.getContentSize();
    return { x: 0, y: 92, width, height: Math.max(0, height - 92) };
  };

  ipcMain.handle('companion:open-url', (_event, raw: string) => {
    try {
      const win = getCompanionWindow();
      const bounds = webBounds();
      if (!win || !bounds) return fail('随身窗口未打开');
      let url = String(raw || '').trim();
      if (!url) return fail('请输入网址');
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      sidebarWeb.showExternal(
        win,
        { id: 'companion-' + Date.now(), title: url, url },
        bounds
      );
      if (resizeHandler) win.removeListener('resize', resizeHandler);
      resizeHandler = () => {
        const next = webBounds();
        if (next) sidebarWeb.updateExternalBounds(next);
      };
      win.on('resize', resizeHandler);
      return ok(true);
    } catch (error) {
      return fail(error);
    }
  });

  ipcMain.handle('companion:open-page', (_event, pageId: string) => {
    try {
      const win = getCompanionWindow();
      if (!win) return fail('随身窗口未打开');
      const page = loadSettings().general.sidebarPages.find((item) => item.id === pageId);
      if (!page) return fail('找不到这个侧栏网页');
      const bounds = () => {
        const [width, height] = win.getContentSize();
        return { x: 0, y: 92, width, height: Math.max(0, height - 92) };
      };
      sidebarWeb.showExternal(win, page, bounds());
      if (resizeHandler) win.removeListener('resize', resizeHandler);
      resizeHandler = () => sidebarWeb.updateExternalBounds(bounds());
      win.on('resize', resizeHandler);
      return ok(true);
    } catch (error) {
      return fail(error);
    }
  });

  ipcMain.handle('companion:web-back', () => {
    sidebarWeb.goBack();
    return ok(true);
  });
  ipcMain.handle('companion:web-forward', () => {
    sidebarWeb.goForward();
    return ok(true);
  });
  ipcMain.handle('companion:web-reload', () => {
    sidebarWeb.reloadActive();
    return ok(true);
  });

  ipcMain.handle('companion:close-page', () => {
    sidebarWeb.hideExternal();
    return ok(true);
  });

  setCompanionClosedHandler(() => {
    sidebarWeb.hideExternal();
    resizeHandler = null;
  });
}
