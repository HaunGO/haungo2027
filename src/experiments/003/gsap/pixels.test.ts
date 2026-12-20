import { describe, expect, it } from 'vitest';
import {
  PIXEL_CELL_LIMITS,
  PIXEL_COVERAGE_MIN,
  pixelCellSize,
  pixelFill,
  pixelMix,
} from './pixels';

describe('pointer pixelation', () => {
  it('uses big square pixels that stay within chunky limits', () => {
    expect(pixelCellSize(200)).toBe(PIXEL_CELL_LIMITS.min);
    expect(pixelCellSize(700)).toBeCloseTo(700 / 20);
    expect(pixelCellSize(2000)).toBe(PIXEL_CELL_LIMITS.max);
  });

  it('is fully pixelated in the core and eases to crisp at the rim', () => {
    expect(pixelMix(0, 100)).toBe(1);
    expect(pixelMix(40, 100)).toBe(1);
    expect(pixelMix(72.5, 100)).toBeCloseTo(0.5);
    expect(pixelMix(100, 100)).toBe(0);
    expect(pixelMix(140, 100)).toBe(0);
    expect(pixelMix(10, 0)).toBe(0);
    expect(pixelMix(60, 100)).toBeGreaterThan(pixelMix(85, 100));
  });

  it('draws fat blocks on ink and smaller squares on partial edges', () => {
    expect(pixelFill(0)).toBe(0);
    expect(pixelFill(PIXEL_COVERAGE_MIN - 0.01)).toBe(0);
    expect(pixelFill(1)).toBeCloseTo(1);
    expect(pixelFill(0.3)).toBeGreaterThanOrEqual(0.62);
    expect(pixelFill(0.3)).toBeLessThan(pixelFill(0.9));
  });
});
