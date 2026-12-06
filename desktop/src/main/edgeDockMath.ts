export interface RectLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type DockSide = 'left' | 'right';

export const ICON_SIZE = 44;
export const EDGE_THRESHOLD = 8;

/** 判断窗口是否贴住某块屏幕的左右边缘。 */
export function detectDockEdge(
  bounds: RectLike,
  workArea: RectLike,
  threshold = EDGE_THRESHOLD
): DockSide | null {
  if (bounds.width < 320 || bounds.height < 200) return null;
  if (bounds.y + bounds.height <= workArea.y || bounds.y >= workArea.y + workArea.height) return null;
  const nearLeft = Math.abs(bounds.x - workArea.x) <= threshold;
  const nearRight = Math.abs(bounds.x + bounds.width - (workArea.x + workArea.width)) <= threshold;
  if (nearLeft && !nearRight) return 'left';
  if (nearRight && !nearLeft) return 'right';
  return null;
}

/** 图标沿边缘拖动时，把 y 限制在可视区域内。 */
export function clampIconY(y: number, workArea: RectLike, size = ICON_SIZE): number {
  const min = workArea.y + 4;
  const max = workArea.y + workArea.height - size - 4;
  return Math.round(Math.max(min, Math.min(max, y)));
}
