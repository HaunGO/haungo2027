import { describe, expect, it } from 'vitest';
import {
  INTRO_JITTER,
  INTRO_SWEEP,
  introStart,
  PIXEL_CELL_LIMITS,
  PIXEL_COVERAGE_MIN,
  PIXEL_GOLD_SHARE,
  PIXEL_GOLDS,
  PIXEL_THUMB_CLEARANCE,
  pixelBite,
  pixelCellSize,
  pixelColor,
  pixelFill,
  pixelMix,
  thumbSpread,
} from './pixels';

describe('pointer pixelation', () => {
  it('uses big square pixels that stay within chunky limits', () => {
    expect(pixelCellSize(200)).toBe(PIXEL_CELL_LIMITS.min);
    expect(pixelCellSize(700)).toBeCloseTo(700 / 46);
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

  it('turns a steady share of blocks gold', () => {
    const golds: readonly string[] = PIXEL_GOLDS;
    let gold = 0;
    for (let col = 0; col < 50; col++) {
      for (let row = 0; row < 50; row++) {
        const color = pixelColor(col, row);
        expect(pixelColor(col, row)).toBe(color);
        if (golds.includes(color)) gold++;
      }
    }
    expect(gold / 2500).toBeGreaterThan(PIXEL_GOLD_SHARE - 0.06);
    expect(gold / 2500).toBeLessThan(PIXEL_GOLD_SHARE + 0.06);
  });

  it('bites the letters away quarter by quarter, never at rest and always when lifted', () => {
    const bites = [pixelBite(0, 0), pixelBite(1, 0), pixelBite(0, 1), pixelBite(1, 1)];
    expect(new Set(bites).size).toBe(4);
    expect(Math.min(...bites)).toBeGreaterThan(0);
    expect(Math.max(...bites)).toBeLessThan(1);
  });

  it('sweeps the intro from left to right with a ragged edge', () => {
    expect(introStart(0, 0, 0)).toBeLessThanOrEqual(INTRO_JITTER);
    expect(introStart(3, 2, 1)).toBeGreaterThanOrEqual(INTRO_SWEEP);
    expect(introStart(3, 2, 1)).toBeLessThanOrEqual(INTRO_SWEEP + INTRO_JITTER);
    expect(introStart(3, 0, 0.5)).not.toBe(introStart(3, 1, 0.5));
  });

  it('opens a ring around a thumb and leaves the rim alone', () => {
    for (const distance of [0, 10, 30, 60]) {
      expect(distance + thumbSpread(distance, 63)).toBeGreaterThanOrEqual(PIXEL_THUMB_CLEARANCE);
    }
    expect(thumbSpread(63, 63)).toBe(0);
    expect(thumbSpread(90, 63)).toBe(0);
  });
});
