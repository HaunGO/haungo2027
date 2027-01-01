import { describe, expect, it } from 'vitest';
import { bladeTip, segmentHitsBox } from './sword';

const tile = { left: 100, top: 100, right: 160, bottom: 160 };

describe('bladeTip', () => {
  it('sits to the right of the grip when the sword is level', () => {
    const tip = bladeTip({ x: 0, y: 0 }, 200, 60, 0);
    expect(tip.x).toBeCloseTo(170);
    expect(tip.y).toBeCloseTo(1.2);
  });

  it('swings the tip upward for a negative rotation', () => {
    const tip = bladeTip({ x: 10, y: 10 }, 200, 60, -90);
    expect(tip.y).toBeLessThan(10);
  });
});

describe('segmentHitsBox', () => {
  it('catches a fast swing that jumps clean over the tile', () => {
    expect(segmentHitsBox({ x: 40, y: 130 }, { x: 220, y: 130 }, tile, 0)).toBe(true);
  });

  it('misses a swing that stays clear of the tile', () => {
    expect(segmentHitsBox({ x: 40, y: 20 }, { x: 220, y: 20 }, tile, 0)).toBe(false);
  });

  it('counts a near miss once padding is allowed', () => {
    expect(segmentHitsBox({ x: 40, y: 92 }, { x: 220, y: 92 }, tile, 0)).toBe(false);
    expect(segmentHitsBox({ x: 40, y: 92 }, { x: 220, y: 92 }, tile, 10)).toBe(true);
  });
});
