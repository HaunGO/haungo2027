import { describe, expect, it } from 'vitest';
import {
  distanceToRect,
  GOO_DEVIATION,
  GOO_HIT_PX,
  gooDeviationForDistance,
  letterInBrush,
  smoothDamp,
} from './goo';

describe('pointer goo hit', () => {
  it('is about 100px wide', () => {
    expect(GOO_HIT_PX).toBeGreaterThanOrEqual(90);
    expect(GOO_HIT_PX).toBeLessThanOrEqual(110);
  });

  it('melts ink inside the disc and leaves the rest alone', () => {
    expect(letterInBrush(0)).toBe(true);
    expect(letterInBrush(GOO_HIT_PX / 2)).toBe(true);
    expect(letterInBrush(GOO_HIT_PX / 2 + 0.5)).toBe(false);
  });

  it('eases from a little gooey at the rim to very gooey on the ink', () => {
    const rim = gooDeviationForDistance(GOO_HIT_PX / 2);
    const mid = gooDeviationForDistance(GOO_HIT_PX / 4);
    const ink = gooDeviationForDistance(0);
    expect(rim).toBeCloseTo(GOO_DEVIATION.min);
    expect(ink).toBeCloseTo(GOO_DEVIATION.max);
    expect(mid).toBeGreaterThan(rim);
    expect(mid).toBeLessThan(ink);
    expect(ink).toBeGreaterThan(rim * 4);
    expect(gooDeviationForDistance(GOO_HIT_PX / 2 + 1)).toBe(0);
  });

  it('does not kick the melt when the target jumps to full goo', () => {
    const first = smoothDamp(GOO_DEVIATION.min, GOO_DEVIATION.max, 0, 0.95, 1 / 60);
    expect(first.value).toBeGreaterThan(GOO_DEVIATION.min);
    expect(first.value).toBeLessThan(GOO_DEVIATION.min + 0.4);
    expect(first.velocity).toBeGreaterThan(0);
  });

  it('measures distance to the ink, not just its center', () => {
    const rect = { left: 100, top: 40, right: 160, bottom: 90 };
    expect(distanceToRect(130, 60, rect)).toBe(0);
    expect(distanceToRect(80, 60, rect)).toBe(20);
    expect(distanceToRect(80, 20, rect)).toBeCloseTo(Math.hypot(20, 20));
  });
});
