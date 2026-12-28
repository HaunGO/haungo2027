import { describe, expect, it } from 'vitest';
import { DEPTHS, fromCenter, stepSpring } from './parallax';

describe('parallax', () => {
  it('maps the pointer to -1 through 1 and clamps outside the world', () => {
    expect(fromCenter(100, 100, 200)).toBe(-1);
    expect(fromCenter(200, 100, 200)).toBe(0);
    expect(fromCenter(300, 100, 200)).toBe(1);
    expect(fromCenter(900, 100, 200)).toBe(1);
    expect(fromCenter(5, 0, 0)).toBe(0);
  });

  it('drifts farther the closer a layer is', () => {
    const { sky, disc, stars, words, tongue, ring } = DEPTHS;
    const order = [sky, disc, stars, words, tongue, ring].map((feel) => feel.drift);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('overshoots, then settles on the target', () => {
    for (const { stiffness, damping } of Object.values(DEPTHS)) {
      const spring = { value: 0, velocity: 0, target: 1 };
      let peak = 0;
      for (let i = 0; i < 240 * 6; i += 1) {
        stepSpring(spring, stiffness, damping, 1 / 240);
        peak = Math.max(peak, spring.value);
      }
      expect(peak).toBeGreaterThan(1.05);
      expect(spring.value).toBeCloseTo(1, 3);
    }
  });
});
