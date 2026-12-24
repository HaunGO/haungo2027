import { describe, expect, it } from 'vitest';
import {
  ACT_TIMING,
  createPendulumState,
  ROCK_PERIOD_EARLY,
  sampleRockingState,
  staggeredPeel,
  stepPendulum,
} from './rockingPhysics';

describe('005 Rocking Red physics', () => {
  it('follows the four-act choreography timings cleanly', () => {
    const act1 = sampleRockingState(2.0);
    expect(act1.act).toBe('rock');
    expect(act1.videoOpacity).toBe(1);
    expect(act1.swirlWeight).toBe(0);
    expect(act1.logoOpacity).toBe(0);

    const act2 = sampleRockingState(8.5);
    expect(act2.act).toBe('swirl');
    expect(act2.videoOpacity).toBe(1);
    expect(act2.swirlWeight).toBeGreaterThan(0.95);
    expect(act2.resolveProgress).toBe(0);

    const act3 = sampleRockingState(14.5);
    expect(act3.act).toBe('resolve');
    expect(act3.resolveProgress).toBeGreaterThan(0.35);
    expect(act3.resolveProgress).toBeLessThan(0.6);
    expect(act3.logoOpacity).toBeGreaterThan(0.5);

    const act4 = sampleRockingState(21.0);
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

  it('damps interactive pendulum impulses smoothly back to rest', () => {
    let state = createPendulumState();
    state = stepPendulum(state, 0.016, 18);
    expect(Math.abs(state.velocity)).toBeGreaterThan(0.1);

    // Advance 6 seconds with no external torque
    for (let i = 0; i < 375; i += 1) {
      state = stepPendulum(state, 0.016, 0);
    }
    expect(Math.abs(state.angle)).toBeLessThan(0.02);
    expect(Math.abs(state.velocity)).toBeLessThan(0.05);
  });

  it('keeps whisper hairlines inside late Act 1', () => {
    expect(sampleRockingState(ACT_TIMING.whisperStart - 0.1).whisperWeight).toBe(0);
    expect(sampleRockingState(ACT_TIMING.swirlStart).whisperWeight).toBe(1);
  });
});
