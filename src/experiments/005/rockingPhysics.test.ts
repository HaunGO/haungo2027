import { describe, expect, it } from 'vitest';
import {
  type Grip,
  gripAngle,
  LEVEL,
  ROCK_PERIOD_EARLY,
  sampleRockingState,
  staggeredPeel,
  stepRock,
  VIDEO_TRIM_START,
} from './rockingPhysics';

describe('005 Rocking Red physics', () => {
  it('follows the four-act choreography timings cleanly', () => {
    expect(sampleRockingState(VIDEO_TRIM_START).videoOpacity).toBe(0);

    const act1 = sampleRockingState(VIDEO_TRIM_START + 1.5);
    expect(act1.act).toBe('rock');
    expect(act1.videoOpacity).toBe(1);
    expect(act1.logoOpacity).toBe(0);

    const act2 = sampleRockingState(VIDEO_TRIM_START + 5.4);
    expect(act2.act).toBe('swirl');
    // The slow fade has begun, but the footage still carries the scene
    expect(act2.videoOpacity).toBeLessThan(1);
    expect(act2.videoOpacity).toBeGreaterThan(0.85);
    expect(act2.resolveProgress).toBe(0);

    const act3 = sampleRockingState(VIDEO_TRIM_START + 7.6);
    expect(act3.act).toBe('resolve');
    expect(act3.resolveProgress).toBeGreaterThan(0.35);
    expect(act3.resolveProgress).toBeLessThan(0.6);
    expect(act3.logoOpacity).toBeGreaterThan(0.45);
    expect(act3.videoOpacity).toBeLessThan(0.75);

    const act4 = sampleRockingState(21.833);
    expect(act4.act).toBe('rest');
    expect(act4.videoOpacity).toBe(0);
    expect(act4.resolveProgress).toBe(1);
    expect(act4.logoOpacity).toBe(1);
  });

  it('oscillates near the measured ~1.48s close-up rocking period and damps late', () => {
    const peakEnvelope = sampleRockingState(9.0).envelope;
    const lateEnvelope = sampleRockingState(20.5).envelope;
    expect(peakEnvelope).toBeGreaterThan(lateEnvelope);

    const s0 = sampleRockingState(5.0);
    const sHalf = sampleRockingState(5.0 + ROCK_PERIOD_EARLY / 2);
    // Half a period apart should flip sign of oscillation
    expect(Math.sign(s0.angleRad)).toBe(-Math.sign(sHalf.angleRad));
  });

  it('staggers peel progress so items never redirect all at once', () => {
    const mid = 0.45;
    const first = staggeredPeel(mid, 0, 10);
    const middle = staggeredPeel(mid, 5, 10);
    const last = staggeredPeel(mid, 9, 10);
    expect(first).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(last);
    expect(staggeredPeel(0, 0, 10)).toBe(0);
    expect(staggeredPeel(1, 9, 10)).toBe(1);
  });

  describe('grab, drag, let go', () => {
    const REACH = 0.2;
    const LIMIT = 0.26;
    const run = (from: typeof LEVEL, seconds: number, grip: (t: number) => Grip | null) => {
      const path = [from];
      for (let i = 0; i < seconds * 60; i += 1) {
        path.push(stepRock(path.at(-1) ?? from, 1 / 60, grip(i / 60), LIMIT));
      }
      return path;
    };
    const end = (path: (typeof LEVEL)[]) => path.at(-1) ?? LEVEL;
    const widest = (path: (typeof LEVEL)[]) => Math.max(...path.map((r) => Math.abs(r.angle)));
    const still = (angle: number) => () => ({ angle, velocity: 0 });
    const free = () => null;
    /** A hand sweeping from one side to the other in `seconds`. */
    const sweep = (seconds: number) => (t: number) => ({
      angle: -0.1 + (0.2 * t) / seconds,
      velocity: 0.2 / seconds,
    });

    it('leans further the further out the hand is', () => {
      expect(gripAngle(0, REACH)).toBe(0);
      expect(gripAngle(0.8, REACH)).toBeGreaterThan(gripAngle(0.4, REACH));
      expect(gripAngle(-3, REACH)).toBeCloseTo(-REACH);
    });

    it('stays where it is held', () => {
      expect(end(run(LEVEL, 3, still(0.12))).angle).toBeCloseTo(0.12, 4);
    });

    it('rocks through level when let go, then rests', () => {
      const path = run({ angle: 0.12, velocity: 0 }, 14, free);
      expect(Math.min(...path.map((r) => r.angle))).toBeLessThan(-0.07);
      expect(Math.abs(end(path).angle)).toBeLessThan(0.002);
    });

    it('swings wider the faster it is thrown', () => {
      const from = { angle: -0.1, velocity: 0 };
      const slow = widest(run(end(run(from, 1, sweep(1))), 3, free));
      const fast = widest(run(end(run(from, 0.25, sweep(0.25))), 3, free));
      expect(fast).toBeGreaterThan(slow * 1.25);
    });

    it('builds when the hand rocks in rhythm, but never tips over', () => {
      const rhythm = (rate: number, size: number) => (t: number) => ({
        angle: size * Math.sin(rate * t),
        velocity: size * rate * Math.cos(rate * t),
      });
      expect(widest(run(LEVEL, 6, rhythm(4.36, 0.1)))).toBeGreaterThan(0.12);
      for (const rate of [2, 4.36, 7, 12, 30]) {
        const path = run(LEVEL, 8, rhythm(rate, REACH));
        expect(widest(path)).toBeLessThan(LIMIT * 1.4);
        expect(widest(run(end(path), 4, free))).toBeLessThan(LIMIT * 1.4);
      }
    });
  });
});
