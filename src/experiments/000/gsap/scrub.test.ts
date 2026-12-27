import { describe, expect, it } from 'vitest';
import { approach, slideAmountFromX } from './scrub';

describe('Start letter scrub', () => {
  it('spreads on the left of the screen and gathers on the right', () => {
    expect(slideAmountFromX(0, 1000)).toBe(1);
    expect(slideAmountFromX(100, 1000)).toBe(1);
    expect(slideAmountFromX(500, 1000)).toBeCloseTo(0.5);
    expect(slideAmountFromX(900, 1000)).toBe(0);
    expect(slideAmountFromX(1000, 1000)).toBe(0);
  });

  it('stays closed when the screen has no width', () => {
    expect(slideAmountFromX(40, 0)).toBe(0);
  });

  it('eases toward the pointer instead of jumping there in one frame', () => {
    const next = approach(0, 1, 1 / 60);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(0.2);
    expect(approach(0.999, 1, 1 / 60)).toBe(1);
  });
});
