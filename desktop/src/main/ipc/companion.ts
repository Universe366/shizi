import { ipcMain } from 'electron';
import { closeCompanionWindow, restoreFromCompanion } from '../companion';

export function registerCompanionIpc(): void {
  ipcMain.handle('companion:close', (event) => {
    closeCompanionWindow(event.sender);
    return { ok: true, data: true };
  });
  ipcMain.handle('companion:restore-main', (event) => {
    restoreFromCompanion(event.sender);
    return { ok: true, data: true };
  });
}
