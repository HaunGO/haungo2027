import { describe, expect, it } from 'vitest';
import { findPeaks, SPARKLE } from './sparkles';

const WIDTH = 100;
const HEIGHT = 50;

function image(points: [column: number, row: number, value: number][]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (const [column, row, value] of points) {
    pixels.fill(value, (row * WIDTH + column) * 4, (row * WIDTH + column) * 4 + 3);
  }
  return pixels;
}

describe('gilded sparkle peaks', () => {
  it('takes bright points in order of brightness and ignores dull metal', () => {
    const peaks = findPeaks(
      image([
        [10, 10, 180],
        [80, 40, 250],
        [50, 25, 60],
      ]),
      WIDTH,
      HEIGHT,
    );
    expect(peaks).toHaveLength(2);
    expect(peaks[0]?.x).toBeCloseTo(0.805);
    expect(peaks[0]?.y).toBeCloseTo(0.19);
    expect(peaks[1]?.x).toBeCloseTo(0.105);
  });

  it('never crowds peaks together or exceeds its limit', () => {
    const everywhere = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255);
    const peaks = findPeaks(everywhere, WIDTH, HEIGHT, 12);
    expect(peaks).toHaveLength(12);
    peaks.forEach((a, i) => {
      for (const b of peaks.slice(i + 1)) {
        const gap = Math.hypot((a.x - b.x) * WIDTH, (a.y - b.y) * HEIGHT);
        expect(gap).toBeGreaterThanOrEqual(SPARKLE.spacing * WIDTH - 1e-6);
      }
    });
  });
});
