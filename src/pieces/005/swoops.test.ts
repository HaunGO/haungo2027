import { describe, expect, it } from 'vitest';
import { pressure, sampleCenterline, swoopOutline } from './swoops';

const line = {
  start: [0, 0],
  handle: [100, -80],
  segments: [
    [200, -80, 300, 0],
    [500, 80, 600, 0],
  ],
} as const;

describe('005 swoops', () => {
  it('samples the centerline at even steps from end to end', () => {
    const points = sampleCenterline(line, 40);
    const steps = points.slice(1).map((p, i) => {
      const from = points[i] ?? p;
      return Math.hypot(p.x - from.x, p.y - from.y);
    });
    expect(points[0]).toEqual({ x: 0, y: 0 });
    expect(points.at(-1)?.x).toBeCloseTo(600);
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.05);
  });

  it('presses hardest at the belly and lifts to nothing at both ends', () => {
    expect(pressure(0, 0.4)).toBeCloseTo(0);
    expect(pressure(0.4, 0.4)).toBeCloseTo(1);
    expect(pressure(1, 0.4)).toBeCloseTo(0);
  });

  it('closes to a point at both ends, even when partly drawn', () => {
    const points = sampleCenterline(line);
    for (const [tail, head] of [
      [0, 1],
      [0, 0.5],
      [0.3, 0.8],
    ] as const) {
      const outline = swoopOutline(points, 20, 0.5, tail, head);
      const half = outline.length / 2;
      const gap = (a: number, b: number) =>
        Math.hypot(
          (outline[a]?.x ?? NaN) - (outline[b]?.x ?? NaN),
          (outline[a]?.y ?? NaN) - (outline[b]?.y ?? NaN),
        );
      expect(gap(0, outline.length - 1)).toBeCloseTo(0);
      expect(gap(half - 1, half)).toBeCloseTo(0);
      expect(gap(Math.floor(half / 2), outline.length - 1 - Math.floor(half / 2))).toBeGreaterThan(
        10,
      );
    }
  });

  it('draws nothing once the tail catches the head', () => {
    expect(swoopOutline(sampleCenterline(line), 20, 0.5, 1, 1)).toEqual([]);
  });
});
