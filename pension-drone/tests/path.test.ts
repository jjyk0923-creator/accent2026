import { describe, expect, it } from 'vitest';
import { arrowHead, fitSize, isTooShort, pathLength, smooth, toImagePoint, visibleArrows, widthAt } from '../src/lib/path';

const p = (x: number, y: number) => ({ x, y });

describe('path', () => {
  it('measures length and rejects taps', () => {
    expect(pathLength([p(0, 0), p(3, 4), p(3, 10)])).toBe(11);
    expect(isTooShort([p(1, 1)], 10)).toBe(true);
    expect(isTooShort([p(0, 0), p(2, 0)], 10)).toBe(true);
    expect(isTooShort([p(0, 0), p(20, 0)], 10)).toBe(false);
  });
  it('smooths jitter while keeping both ends', () => {
    const raw = Array.from({ length: 41 }, (_, i) => p(i * 5, i % 2 ? 6 : -6));
    const out = smooth(raw, 10);
    expect(out[0]).toEqual(raw[0]);
    expect(out.at(-1)).toEqual(raw.at(-1));
    expect(Math.max(...out.slice(3, -3).map((q) => Math.abs(q.y)))).toBeLessThan(3);
  });
  it('tapers in the course direction', () => {
    expect(widthAt(0, 'grow', 10)).toBeCloseTo(3.5);
    expect(widthAt(1, 'grow', 10)).toBeCloseTo(16);
    expect(widthAt(0, 'shrink', 10)).toBeCloseTo(16);
    expect(widthAt(1, 'shrink', 10)).toBeCloseTo(3.5);
  });
  it('points the arrow head along the end of the path', () => {
    const [tip, a, b] = arrowHead([p(0, 0), p(50, 0), p(100, 0)], 20)!;
    expect(tip.x).toBeGreaterThan(100);
    expect(a.x).toBeLessThan(tip.x);
    expect(b.x).toBeCloseTo(a.x);
    expect(a.y).toBeCloseTo(-b.y);
    expect(arrowHead([p(1, 1), p(1, 1)], 20)).toBeNull();
  });
  it('limits the long side to 2048 without upscaling', () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 2048, height: 1536 });
    expect(fitSize(3000, 4000)).toEqual({ width: 1536, height: 2048 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it('maps a touch on the shrunken preview to image pixels, clamped', () => {
    const rect = { left: 10, top: 20, width: 400, height: 300 };
    const size = { width: 2048, height: 1536 };
    expect(toImagePoint(p(210, 170), rect, size)).toEqual(p(1024, 768));
    expect(toImagePoint(p(0, 999), rect, size)).toEqual(p(0, 1536));
  });
  it('keeps at most three arrows, only for orbit', () => {
    expect(visibleArrows('orbit', [1, 2, 3, 4])).toEqual([2, 3, 4]);
    expect(visibleArrows('dive', [1])).toEqual([]);
  });
});
