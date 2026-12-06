export interface RectLike { x: number; y: number; width: number; height: number }
export type DockSide = 'left' | 'right';
export type IconEdge = 'left' | 'right' | 'top' | 'bottom' | null;

export const ICON_SIZE = 40;
export const EDGE_THRESHOLD = 12;

/** 主窗口是否贴住某块屏幕的左右边缘。 */
export function detectDockEdge(bounds: RectLike, workArea: RectLike, threshold = EDGE_THRESHOLD): DockSide | null {
  if (bounds.width < 320 || bounds.height < 200) return null;
  if (bounds.y + bounds.height <= workArea.y || bounds.y >= workArea.y + workArea.height) return null;
  const nearLeft = Math.abs(bounds.x - workArea.x) <= threshold;
  const nearRight = Math.abs(bounds.x + bounds.width - (workArea.x + workArea.width)) <= threshold;
  if (nearLeft && !nearRight) return 'left';
  if (nearRight && !nearLeft) return 'right';
  return null;
}

/** 把图标限制在屏幕内（允许完全可见）。 */
export function clampIcon(x: number, y: number, workArea: RectLike, size = ICON_SIZE): { x: number; y: number } {
  return {
    x: Math.round(Math.max(workArea.x, Math.min(workArea.x + workArea.width - size, x))),
    y: Math.round(Math.max(workArea.y, Math.min(workArea.y + workArea.height - size, y)))
  };
}

/** 靠近边缘时把图标吸附成“只露出一半”，否则保持自由位置。 */
export function snapIcon(
  x: number,
  y: number,
  workArea: RectLike,
  size = ICON_SIZE,
  threshold = 28
): { x: number; y: number; edge: IconEdge } {
  const base = clampIcon(x, y, workArea, size);
  const left = base.x - workArea.x;
  const right = workArea.x + workArea.width - (base.x + size);
  const top = base.y - workArea.y;
  const bottom = workArea.y + workArea.height - (base.y + size);
  const nearest = Math.min(left, right, top, bottom);
  if (nearest > threshold) return { ...base, edge: null };
  if (nearest === left) return { x: workArea.x - Math.round(size / 2), y: base.y, edge: 'left' };
  if (nearest === right) return { x: workArea.x + workArea.width - Math.round(size / 2), y: base.y, edge: 'right' };
  if (nearest === top) return { x: base.x, y: workArea.y - Math.round(size / 2), edge: 'top' };
  return { x: base.x, y: workArea.y + workArea.height - Math.round(size / 2), edge: 'bottom' };
}

/** 悬停/预览时把半隐藏的图标移回屏幕内。 */
export function revealIcon(
  x: number,
  y: number,
  workArea: RectLike,
  edge: IconEdge,
  size = ICON_SIZE
): { x: number; y: number } {
  if (!edge) return { x, y };
  if (edge === 'left') return { x: workArea.x + 2, y };
  if (edge === 'right') return { x: workArea.x + workArea.width - size - 2, y };
  if (edge === 'top') return { x, y: workArea.y + 2 };
  return { x, y: workArea.y + workArea.height - size - 2 };
}
