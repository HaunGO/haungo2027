import { describe, expect, it, vi } from 'vitest';
import { createEntrance, FLOW, initialEntrance, POUR_END } from './entrance';

function setup() {
  const state = initialEntrance();
  const onComplete = vi.fn();
  const timeline = createEntrance(state, { onUpdate: vi.fn(), onComplete }).pause();
  return { state, onComplete, timeline };
}

describe('gilded entrance', () => {
  it('starts with no metal showing', () => {
    expect(initialEntrance().pour).toBeLessThanOrEqual(-FLOW.feather);
    expect(initialEntrance().glintStrength).toBe(0);
  });

  it('finishes under five seconds with the metal filled, cooled and free of glint', () => {
    const { state, onComplete, timeline } = setup();
    expect(timeline.duration()).toBeLessThan(5);

    timeline.progress(1);

    expect(state.pour).toBeCloseTo(POUR_END);
    expect(Math.exp(-(state.pour - 1 - FLOW.relief) / FLOW.cooling)).toBeLessThan(0.01);
    expect(state.glintStrength).toBeCloseTo(0);
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it('only ever moves the pour forward', () => {
    const { state, timeline } = setup();
    let previous = state.pour;
    for (let time = 0; time <= timeline.duration(); time += 0.1) {
      timeline.time(time);
      expect(state.pour).toBeGreaterThanOrEqual(previous);
      previous = state.pour;
    }
  });
});
