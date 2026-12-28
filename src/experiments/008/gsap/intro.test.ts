import { describe, expect, it } from 'vitest';
import { createIntroTimeline } from './intro';

describe('createIntroTimeline', () => {
  it('builds a fade that can finish', () => {
    const sky = document.createElement('div');
    const stage = document.createElement('div');
    let done = false;
    const timeline = createIntroTimeline(sky, stage, () => {
      done = true;
    });
    expect(timeline.duration()).toBeGreaterThan(1);
    timeline.progress(1);
    expect(done).toBe(true);
    timeline.kill();
  });
});
