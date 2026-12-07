export interface RectLike { x: number; y: number; width: number; height: number }
export type DockSide = 'left' | 'right';
export type IconEdge = 'left' | 'right' | 'top' | 'bottom' | null;

export const ICON_SIZE = 40;
export const EDGE_THRESHOLD = 12;

export function detectDockEdge(bounds: RectLike, workArea: RectLike, threshold = EDGE_THRESHOLD): DockSide | null {
  if (bounds.width < 320 || bounds.height < 200) return null;
  if (bounds.y + bounds.height <= workArea.y || bounds.y >= workArea.y + workArea.height) return null;
  const right = workArea.x + workArea.width;
  const centerX = bounds.x + bounds.width / 2;
  // 窗口一旦越过边缘（含拖出屏幕一部分）就算贴边，不再要求严格落在阈值内。
  const nearLeft = bounds.x <= workArea.x + threshold || centerX <= workArea.x + 2;
  const nearRight = bounds.x + bounds.width >= right - threshold || centerX >= right - 2;
  if (nearLeft && !nearRight) return 'left';
  if (nearRight && !nearLeft) return 'right';
  return null;
}

export function clampIcon(x: number, y: number, workArea: RectLike, size = ICON_SIZE): { x: number; y: number } {
  return {
    x: Math.round(Math.max(workArea.x, Math.min(workArea.x + workArea.width - size, x))),
    y: Math.round(Math.max(workArea.y, Math.min(workArea.y + workArea.height - size, y)))
  };
}

export interface Placement {
  x: number;
  y: number;
  edge: IconEdge;
  /** 图标在窗口内部再偏移多少（用于半裁切，不移动窗口） */
  offsetX: number;
  offsetY: number;
}

/** 吸附到最近的屏幕边缘：窗口保持完全在屏内，只把图标内容向屏幕外偏移半个身位。 */
export function snapIcon(
  x: number,
  y: number,
  workArea: RectLike,
  size = ICON_SIZE,
  threshold = 30
): Placement {
  const base = clampIcon(x, y, workArea, size);
  const distances = {
    left: base.x - workArea.x,
    right: workArea.x + workArea.width - (base.x + size),
    top: base.y - workArea.y,
    bottom: workArea.y + workArea.height - (base.y + size)
  } as const;
  const entries = Object.entries(distances) as Array<[Exclude<IconEdge, null>, number]>;
  const [edge, distance] = entries.reduce((a, b) => (b[1] < a[1] ? b : a));
  if (distance > threshold) return { ...base, edge: null, offsetX: 0, offsetY: 0 };
  // 贴边但完全可见：屏幕边缘会吞掉点击，半隐藏只剩一条，实际很难点中。
  if (edge === 'left') return { x: workArea.x, y: base.y, edge, offsetX: 0, offsetY: 0 };
  if (edge === 'right') return { x: workArea.x + workArea.width - size, y: base.y, edge, offsetX: 0, offsetY: 0 };
  if (edge === 'top') return { x: base.x, y: workArea.y, edge, offsetX: 0, offsetY: 0 };
  return { x: base.x, y: workArea.y + workArea.height - size, edge, offsetX: 0, offsetY: 0 };
}
