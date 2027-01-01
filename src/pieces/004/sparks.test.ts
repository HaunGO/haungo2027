import { describe, expect, it } from 'vitest';
import {
  createParticles,
  meanError,
  PEAK_PULL_END,
  PEAK_PULL_START,
  sampleTargets,
  scatterRadius,
  sparkStep,
  stepParticle,
  videoEnergy,
  videoFormation,
  type Particle,
  type PointerState,
  type Stage,
} from './sparks';
import { isVideoFile, luminance, PHONE_CLIP_FILE, pickBundledVideo } from './videoSource';
import { wordmarkWidthFor } from './sparkStage';

function raster(width: number, height: number, ink: (x: number, y: number) => boolean) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (ink(x, y)) data[(y * width + x) * 4 + 3] = 255;
    }
  }
  return data;
}

const stage: Stage = {
  width: 800,
  height: 500,
  wordmark: { x: 200, y: 180, width: 400, height: 168 },
};

const idlePointer: PointerState = {
  x: -1e4,
  y: -1e4,
  vx: 0,
  vy: 0,
  active: false,
  touch: false,
  burst: false,
};

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe('target sampling', () => {
  it('places targets only on ink and offsets them into stage space', () => {
    const data = raster(100, 50, (x, y) => x >= 20 && x < 60 && y >= 10 && y < 30);
    const targets = sampleTargets(data, 100, 50, 4, 10, 5);
    expect(targets.length).toBeGreaterThan(20);
    for (const t of targets) {
      expect(t.x).toBeGreaterThanOrEqual(20 + 10 - 1);
      expect(t.x).toBeLessThanOrEqual(60 + 10 + 1);
      expect(t.y).toBeGreaterThanOrEqual(10 + 5 - 1);
      expect(t.y).toBeLessThanOrEqual(30 + 5 + 1);
    }
  });

  it('returns nothing for an empty raster or invalid step', () => {
    const empty = raster(40, 20, () => false);
    expect(sampleTargets(empty, 40, 20, 3)).toEqual([]);
    expect(sampleTargets(empty, 40, 20, 0)).toEqual([]);
  });

  it('keeps particle spacing within chunky limits', () => {
    expect(sparkStep(100)).toBe(2);
    expect(sparkStep(5000)).toBe(5.5);
  });
});

describe('materialization physics', () => {
  const targets = Array.from({ length: 60 }, (_, i) => ({
    x: 220 + (i % 12) * 30,
    y: 200 + Math.floor(i / 12) * 28,
    coverage: 1,
    u: (i % 12) / 12,
  }));

  function simulate(particles: Particle[], seconds: number, pointer = idlePointer, gather = false) {
    const dt = 1 / 60;
    let time = 0;
    for (let i = 0; i < seconds / dt; i++) {
      time += dt;
      for (const p of particles) {
        stepParticle(p, dt, {
          time,
          stage,
          pointer,
          wordmarkWidth: stage.wordmark.width,
          intro: true,
          gather,
        });
      }
      pointer.burst = false;
    }
  }

  it('springs particles from the field into the letterform targets', () => {
    const particles = createParticles(targets, stage, true, seeded());
    const startError = meanError(particles);
    expect(startError).toBeGreaterThan(50);
    simulate(particles, 6);
    expect(meanError(particles)).toBeLessThan(1.5);
  });

  it('lets sparks drift freely while gathering instead of forming the logo', () => {
    const particles = createParticles(targets, stage, true, seeded(3));
    simulate(particles, 8, idlePointer, true);
    expect(meanError(particles)).toBeGreaterThan(40);
  });

  it('scatters particles away from a pointer burst and re-coalesces afterwards', () => {
    const particles = createParticles(targets, stage, false, seeded(5));
    simulate(particles, 2);
    expect(meanError(particles)).toBeLessThan(1.5);
    const burst: PointerState = { ...idlePointer, x: 380, y: 250, active: true, burst: true };
    for (let k = 0; k < 12; k++) {
      burst.burst = true;
      simulate(particles, 1 / 60, burst);
    }
    expect(meanError(particles)).toBeGreaterThan(1.5);
    expect(particles.some((p) => p.knocked)).toBe(true);
    simulate(particles, 5);
    expect(meanError(particles)).toBeLessThan(1.5);
    expect(particles.every((p) => !p.knocked)).toBe(true);
  });

  it('gives touch a wider scatter radius than mouse', () => {
    expect(scatterRadius(600, true)).toBeGreaterThan(scatterRadius(600, false));
  });
});

describe('video timeline', () => {
  it('holds the sparks until the peak, then forms the logo and keeps it', () => {
    expect(videoFormation(0)).toBe(0);
    expect(videoFormation(PEAK_PULL_START)).toBe(0);
    expect(videoFormation((PEAK_PULL_START + PEAK_PULL_END) / 2)).toBeCloseTo(0.5);
    expect(videoFormation(PEAK_PULL_END)).toBe(1);
    expect(videoFormation(42)).toBe(1);
  });

  it('raises spark energy during the leaf-blower geyser', () => {
    expect(videoEnergy(5)).toBeLessThan(videoEnergy(20));
    expect(videoEnergy(20)).toBeGreaterThan(0.9);
    expect(videoEnergy(40)).toBeLessThan(0.2);
  });
});

describe('video source selection', () => {
  it('prefers spark-source and falls back to procedural when no video is bundled', () => {
    expect(pickBundledVideo({})).toBeUndefined();
    expect(
      pickBundledVideo({
        './assets/a-clip.mp4': '/a.mp4',
        './assets/spark-source.mp4': '/spark.mp4',
      }),
    ).toBe('/spark.mp4');
    expect(
      pickBundledVideo(
        { './assets/barrel-phone.mp4': '/phone.mp4', './assets/spark-source.mp4': '/spark.mp4' },
        PHONE_CLIP_FILE,
      ),
    ).toBe('/phone.mp4');
    expect(pickBundledVideo({ './assets/wordmark.svg': '/x.svg' })).toBeUndefined();
  });

  it('recognises dropped video files', () => {
    expect(isVideoFile({ type: 'video/quicktime', name: 'IMG_3070.mov' })).toBe(true);
    expect(isVideoFile({ name: 'clip.MP4' })).toBe(true);
    expect(isVideoFile({ type: 'image/png', name: 'a.png' })).toBe(false);
  });

  it('computes luminance', () => {
    expect(luminance(255, 255, 255)).toBeCloseTo(1);
    expect(luminance(0, 0, 0)).toBe(0);
  });
});

describe('wordmark sizing', () => {
  it('keeps the wordmark inside phone viewports', () => {
    expect(wordmarkWidthFor(390, 844)).toBeLessThanOrEqual(390 * 0.86 + 0.01);
    expect(wordmarkWidthFor(1440, 900)).toBeLessThanOrEqual(13 * 16 * 4.04098 + 0.01);
  });
});
