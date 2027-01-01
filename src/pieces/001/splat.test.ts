import { describe, expect, it } from 'vitest';
import { createFinger, WORDMARK, type Finger } from './goo';
import { createSplat, POINT_SIZE, SPACING, type Splat } from './splat';

const FRAME = 1 / 60;
const CENTER = { x: WORDMARK.width / 2, y: WORDMARK.height / 2 };

/** Three blocks standing in for .net, HAU and NGO, in the order they drop. */
const BLOCKS = [
  [290, 110],
  [60, 10],
  [290, 10],
] as const;
/** The upper edge of the stage. */
const TOP = -200;
const PER_BLOCK = 300;
const home = new Float32Array(
  BLOCKS.flatMap(([left, top]) =>
    Array.from({ length: PER_BLOCK }, (_, i) => [
      left + (i % 20) * SPACING,
      top + Math.floor(i / 20) * SPACING,
    ]).flat(),
  ),
);

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function run(splat: Splat, seconds: number, fingers: readonly Finger[] = [], frame = FRAME): void {
  for (let t = 0; t < seconds - 1e-9; t += frame) splat.step(frame, fingers);
}

/** Every particle's distance from a point, nearest first. */
function distances(splat: Splat, x: number, y: number): number[] {
  return Array.from({ length: home.length / 2 }, (_, i) =>
    Math.hypot(
      (splat.points[i * POINT_SIZE] ?? 0) - x,
      (splat.points[i * POINT_SIZE + 1] ?? 0) - y,
    ),
  ).sort((a, b) => a - b);
}

/** How far the goo reaches from the middle, leaving out the most distant drops. */
function radius(splat: Splat): number {
  const all = distances(splat, CENTER.x, CENTER.y);
  return all[Math.floor(all.length * 0.9)] ?? 0;
}

describe('the splat', () => {
  it('drops three dollops in from above, one by one, each onto its own letters, then fills them', () => {
    const splat = createSplat(home, seeded(1));
    expect(splat.settled()).toBe(1);
    expect(splat.step(FRAME, [])).toBe(false);
    splat.start(TOP);
    splat.step(FRAME, []);
    expect(splat.bounds[3]).toBeLessThan(TOP);
    run(splat, 0.18);
    const inView = BLOCKS.map((_, n) => (splat.points[n * PER_BLOCK * POINT_SIZE + 1] ?? 0) > TOP);
    expect(inView).toEqual([true, false, false]);
    run(splat, 0.7);
    expect(splat.settled()).toBe(0);
    BLOCKS.forEach(([left, top], n) => {
      let [x, y] = [0, 0];
      for (let i = n * PER_BLOCK; i < (n + 1) * PER_BLOCK; i++) {
        x += (splat.points[i * POINT_SIZE] ?? 0) / PER_BLOCK;
        y += (splat.points[i * POINT_SIZE + 1] ?? 0) / PER_BLOCK;
      }
      expect(Math.hypot(x - left - 40, y - top - 30)).toBeLessThan(30);
    });
    // The letters have to be full by the time the wax has all but taken over.
    run(splat, 2.3);
    expect(splat.settled()).toBeGreaterThan(0.9);
    for (let i = 0; i < home.length; i += 2) {
      const nearest = distances(splat, home[i] ?? 0, home[i + 1] ?? 0)[0] ?? Infinity;
      expect(nearest).toBeLessThan(SPACING * 1.5);
    }
    run(splat, 4.5);
    expect(splat.settled()).toBe(1);
    expect(splat.step(FRAME, [])).toBe(false);
  });

  it('tightens steadily from runny to crisp', () => {
    const splat = createSplat(home, seeded(1));
    splat.start(TOP);
    run(splat, 0.7);
    let before = splat.runny();
    expect(before).toBeGreaterThan(0.95);
    while (splat.step(FRAME, [])) {
      const now = splat.runny();
      expect(now).toBeLessThanOrEqual(before + 1e-9);
      expect(before - now).toBeLessThan(0.03);
      before = now;
    }
    expect(splat.runny()).toBe(0);
  });

  it('never lands the same way twice', () => {
    const one = createSplat(home, seeded(1));
    const other = createSplat(home, seeded(2));
    for (const splat of [one, other]) {
      splat.start(TOP);
      run(splat, 0.7);
    }
    expect(one.points).not.toEqual(other.points);
  });

  it('starts a replay from the shape on screen', () => {
    const splat = createSplat(home, seeded(1));
    splat.start(TOP, (x, y) => [x + 5, y - 5]);
    splat.step(0.001, []);
    const worst = Math.max(
      ...Array.from({ length: home.length / 2 }, (_, i) =>
        Math.hypot(
          (splat.points[i * POINT_SIZE] ?? 0) - (home[i * 2] ?? 0) - 5,
          (splat.points[i * POINT_SIZE + 1] ?? 0) - (home[i * 2 + 1] ?? 0) + 5,
        ),
      ),
    );
    expect(worst).toBeLessThan(1.5);
    expect(splat.settled()).toBeGreaterThan(0.95);
  });

  it('can be thrown again in the middle of a splat without a jump', () => {
    const splat = createSplat(home, seeded(1));
    splat.start(TOP);
    run(splat, 0.8);
    const before = radius(splat);
    splat.start(TOP, (x, y) => [x, y]);
    splat.step(0.001, []);
    expect(Math.abs(radius(splat) - before)).toBeLessThan(2);
  });

  it('leaves by the top and stays together when it is thrown again in flight', () => {
    const splat = createSplat(home, seeded(1));
    splat.start(TOP);
    run(splat, 0.2);
    splat.start(TOP, (x, y) => [x, y]);
    const lowest = splat.bounds[3] ?? 0;
    for (let i = 0; i < 29; i++) {
      splat.step(FRAME, []);
      expect(splat.bounds[3]).toBeLessThan(lowest + 5);
    }
    expect(splat.bounds[3]).toBeLessThan(TOP);
  });

  it('can be caught by a finger while it is on the glass', () => {
    const splat = createSplat(home, seeded(1));
    const untouched = createSplat(home, seeded(1));
    const finger = createFinger(320, 140, 30);
    finger.press = finger.presence = 1;
    for (const goo of [splat, untouched]) {
      goo.start(TOP);
      run(goo, 0.6);
    }
    finger.vx = 200;
    run(splat, 0.2, [finger]);
    run(untouched, 0.2);
    expect(splat.points).not.toEqual(untouched.points);
    expect([...splat.points].every(Number.isFinite)).toBe(true);
  });

  it('survives two frames with the same timestamp', () => {
    const splat = createSplat(home, seeded(1));
    splat.start(TOP);
    run(splat, 0.5);
    splat.step(0, []);
    splat.step(FRAME, []);
    expect([...splat.points].every(Number.isFinite)).toBe(true);
  });

  it('treats a long stall as one ordinary frame', () => {
    const stalled = createSplat(home, seeded(1));
    const steady = createSplat(home, seeded(1));
    for (const splat of [stalled, steady]) {
      splat.start(TOP);
      run(splat, 0.5);
    }
    stalled.step(30, []);
    steady.step(1 / 20, []);
    expect(stalled.points).toEqual(steady.points);
  });
});
