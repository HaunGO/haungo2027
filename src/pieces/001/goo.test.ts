import { describe, expect, it } from 'vitest';
import {
  CELL,
  COLUMNS,
  createFinger,
  createGoo,
  MARGIN,
  MAX_FRAME,
  VERTEX_SIZE,
  type Goo,
} from './goo';

const FRAME = 1 / 60;

function run(goo: Goo, seconds: number, frame = FRAME): void {
  for (let t = 0; t < seconds - 1e-9; t += frame) goo.step(frame);
}

function settled(): Goo {
  const goo = createGoo();
  goo.pour();
  for (let i = 0; i < 1800 && goo.step(FRAME); i++);
  return goo;
}

/** Take hold of the A and pull it down. */
function press(goo: Goo): void {
  const finger = createFinger(120, 50, 30);
  finger.pressed = true;
  finger.targetY = 100;
  goo.fingers.set(1, finger);
}

/** The farthest any point sits from home. */
function displacement(goo: Goo): number {
  let farthest = 0;
  for (let i = 0; i < goo.vertices.length / VERTEX_SIZE; i++) {
    const x = (goo.vertices[i * VERTEX_SIZE] ?? 0) - ((i % COLUMNS) * CELL - MARGIN);
    const y = (goo.vertices[i * VERTEX_SIZE + 1] ?? 0) - (Math.floor(i / COLUMNS) * CELL - MARGIN);
    farthest = Math.max(farthest, Math.hypot(x, y));
  }
  return farthest;
}

/** The largest change in any point's speed between frames, in units per frame. */
function roughness(goo: Goo, frames: number, each: (frame: number) => void): number {
  let before = goo.vertices.slice();
  let speeds: Float32Array | null = null;
  let worst = 0;
  for (let frame = 0; frame < frames; frame++) {
    each(frame);
    goo.step(FRAME);
    const next = goo.vertices.map((value, i) => value - (before[i] ?? 0));
    for (let i = 0; speeds && i < next.length; i += VERTEX_SIZE) {
      const dx = (next[i] ?? 0) - (speeds[i] ?? 0);
      const dy = (next[i + 1] ?? 0) - (speeds[i + 1] ?? 0);
      worst = Math.max(worst, Math.hypot(dx, dy));
    }
    speeds = next;
    before = goo.vertices.slice();
  }
  return worst;
}

describe('the wax', () => {
  it('pours cold into the exact wordmark and sleeps', () => {
    const goo = createGoo();
    press(goo);
    run(goo, 0.5);
    expect(displacement(goo)).toBeGreaterThan(5);
    goo.fingers.clear();
    goo.pour();
    expect(displacement(goo)).toBeLessThan(0.001);
    expect(goo.step(FRAME)).toBe(false);
  });

  it('follows a pressed finger, holds, and comes home after it lets go', () => {
    const goo = settled();
    const finger = createFinger(120, 50, 30);
    finger.pressed = true;
    goo.fingers.set(1, finger);
    run(goo, 0.3);
    finger.targetY = 130;
    run(goo, 1);
    expect(displacement(goo)).toBeGreaterThan(50);
    finger.touching = finger.pressed = false;
    run(goo, 0.25);
    expect(displacement(goo)).toBeGreaterThan(30);
    run(goo, 20);
    expect(goo.fingers.size).toBe(0);
    expect(displacement(goo)).toBeLessThan(0.05);
  });

  it('keeps its speed through a drag, a release and a new grab', () => {
    const goo = settled();
    const finger = createFinger(80, 50, 30);
    const again = createFinger(180, 90, 30);
    const worst = roughness(goo, 234, (frame) => {
      if (frame === 0) goo.fingers.set(1, finger);
      if (frame === 20) finger.pressed = true;
      if (frame > 20 && frame <= 80) finger.targetX = 80 + (frame - 20) * 2;
      if (frame === 81) finger.touching = finger.pressed = false;
      if (frame === 95) {
        again.pressed = true;
        goo.fingers.set(2, again);
      }
      if (frame > 95 && frame <= 140) again.targetY = 90 - (frame - 95) * 2;
      if (frame === 141) again.touching = again.pressed = false;
    });
    expect(worst).toBeLessThan(1.5);
  });

  it('stays awake through two frames with the same timestamp', () => {
    const goo = createGoo();
    press(goo);
    run(goo, 0.5);
    goo.fingers.clear();
    expect(goo.step(0)).toBe(true);
  });

  it('treats a long stall as one ordinary frame', () => {
    const stalled = settled();
    const steady = settled();
    press(stalled);
    press(steady);
    stalled.step(30);
    steady.step(MAX_FRAME);
    expect(stalled.vertices).toEqual(steady.vertices);
  });

  it('moves the same way at 60 and 120 frames a second', () => {
    const slow = settled();
    const fast = settled();
    press(slow);
    press(fast);
    run(slow, 1.5, 1 / 60);
    run(fast, 1.5, 1 / 120);
    expect(displacement(slow)).toBeGreaterThan(5);
    expect(Math.abs(displacement(slow) - displacement(fast))).toBeLessThan(0.5);
  });
});
