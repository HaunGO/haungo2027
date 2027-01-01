import { describe, expect, it } from 'vitest';
import { approach, progressFromPointer } from './scrub';

describe('Start letter scrub', () => {
  const at = (x: number, y: number) => progressFromPointer(x, y, 1000, 600);

  it('sits at the end of the timeline in the center of the screen', () => {
    expect(at(500, 300)).toBe(1);
  });

  it('reaches the start of the timeline at the farthest edge', () => {
    expect(at(0, 300)).toBe(0);
    expect(at(1000, 300)).toBe(0);
    expect(at(0, 0)).toBe(0);
    expect(progressFromPointer(300, 0, 600, 1000)).toBe(0);
    expect(progressFromPointer(300, 1000, 600, 1000)).toBe(0);
  });

  it('maps the same distance equally in every direction', () => {
    const diagonal = 250 * Math.SQRT1_2;
    const points = [
      [250, 0],
      [-250, 0],
      [0, 250],
      [0, -250],
      [diagonal, diagonal],
      [-diagonal, diagonal],
      [diagonal, -diagonal],
      [-diagonal, -diagonal],
    ] as const;
    for (const [dx, dy] of points) {
      expect(at(500 + dx, 300 + dy)).toBeCloseTo(0.5);
    }
  });

  it('moves toward the start as the pointer moves away from the center', () => {
    expect(at(600, 300)).toBeCloseTo(0.8);
    expect(at(900, 300)).toBeCloseTo(0.2);
    expect(at(500, 0)).toBeCloseTo(0.4);
  });

  it('stays at the end when the screen has no size', () => {
    expect(progressFromPointer(40, 40, 0, 600)).toBe(1);
    expect(progressFromPointer(40, 40, 1000, 0)).toBe(1);
  });

  it('eases toward the pointer instead of jumping there in one frame', () => {
    const next = approach(0, 1, 1 / 60);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(0.2);
    expect(approach(0.999, 1, 1 / 60)).toBe(1);
  });
});
