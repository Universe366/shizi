import { describe, expect, it } from 'vitest';
import { clampIcon, detectDockEdge, snapIcon } from './edgeDockMath';

const work = { x: 0, y: 0, width: 1920, height: 1040 };

describe('detectDockEdge', () => {
  it('detects left and right edges', () => {
    expect(detectDockEdge({ x: 0, y: 100, width: 1000, height: 700 }, work)).toBe('left');
    expect(detectDockEdge({ x: 920, y: 100, width: 1000, height: 700 }, work)).toBe('right');
  });
  it('ignores windows away from edges and tiny windows', () => {
    expect(detectDockEdge({ x: 200, y: 100, width: 1000, height: 700 }, work)).toBeNull();
    expect(detectDockEdge({ x: 0, y: 100, width: 200, height: 700 }, work)).toBeNull();
  });
});

describe('clampIcon', () => {
  it('keeps the icon inside the work area', () => {
    expect(clampIcon(-80, -80, work)).toEqual({ x: 0, y: 0 });
    expect(clampIcon(5000, 5000, work)).toEqual({ x: work.width - 40, y: work.height - 40 });
    expect(clampIcon(400, 300, work)).toEqual({ x: 400, y: 300 });
  });
});

describe('snapIcon', () => {
  it('keeps the window on screen and insets the badge at the left edge', () => {
    expect(snapIcon(4, 300, work)).toEqual({ x: 0, y: 300, edge: 'left', offsetX: -20, offsetY: 0 });
  });
  it('insets the badge at the right edge', () => {
    expect(snapIcon(1900, 300, work)).toEqual({ x: 1880, y: 300, edge: 'right', offsetX: 20, offsetY: 0 });
  });
  it('insets the badge at the bottom edge', () => {
    expect(snapIcon(500, 1030, work)).toEqual({ x: 500, y: 1000, edge: 'bottom', offsetX: 0, offsetY: 20 });
  });
  it('keeps free positions away from edges', () => {
    expect(snapIcon(500, 400, work)).toEqual({ x: 500, y: 400, edge: null, offsetX: 0, offsetY: 0 });
  });
});
