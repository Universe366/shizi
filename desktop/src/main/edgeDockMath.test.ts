import { describe, expect, it } from 'vitest';
import { clampIconY, detectDockEdge } from './edgeDockMath';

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
  it('respects the threshold', () => {
    expect(detectDockEdge({ x: 6, y: 100, width: 1000, height: 700 }, work)).toBe('left');
    expect(detectDockEdge({ x: 12, y: 100, width: 1000, height: 700 }, work)).toBeNull();
  });
});

describe('clampIconY', () => {
  it('keeps the icon inside the work area', () => {
    expect(clampIconY(-50, work)).toBe(4);
    expect(clampIconY(5000, work)).toBe(work.height - 44 - 4);
    expect(clampIconY(400, work)).toBe(400);
  });
});
