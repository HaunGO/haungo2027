import gsap from 'gsap';
import type { LightState } from './light';

/** Distances are shares of the artwork's width unless noted. */
export const SPARKLE = {
  /** Most flares alight at once. The shader loops over exactly this many. */
  slots: 6,
  /** Peaks of the carving that can flare, and how far apart they sit. */
  peaks: 90,
  spacing: 0.03,
  minLuma: 0.42,
  /** A peak flares when the light passes this close to its own catching point. */
  catchRadius: 0.022,
  /** How far that catching point can sit from the peak. */
  catchOffset: 0.07,
  /** Seconds before the same peak can flare again, and between any two flares. */
  recovery: 2.6,
  gap: 0.11,
  /** A resting light still finds a peak this often, within this reach. */
  lingerSeconds: [0.8, 1.9],
  lingerReach: 0.17,
  /** Reach of a flare's rays in CSS pixels, and of the rare great one. */
  size: [48, 84],
  greatSize: 170,
  greatChance: 0.14,
} as const;

export interface Peak {
  /** 0 to 1 from the left and from the bottom, like the light. */
  x: number;
  y: number;
}

/** The brightest points of the carving, brightest first, never crowded together. */
export function findPeaks(
  pixels: ArrayLike<number>,
  width: number,
  height: number,
  limit: number = SPARKLE.peaks,
): Peak[] {
  const candidates: { column: number; row: number; luma: number }[] = [];
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const i = (row * width + column) * 4;
      const luma =
        ((pixels[i] ?? 0) * 0.2126 +
          (pixels[i + 1] ?? 0) * 0.7152 +
          (pixels[i + 2] ?? 0) * 0.0722) /
        255;
      if (luma >= SPARKLE.minLuma) candidates.push({ column, row, luma });
    }
  }
  candidates.sort((a, b) => b.luma - a.luma);

  const chosen: typeof candidates = [];
  const spacing = SPARKLE.spacing * width;
  for (const candidate of candidates) {
    if (chosen.length === limit) break;
    const crowded = chosen.some(
      (peak) => Math.hypot(peak.column - candidate.column, peak.row - candidate.row) < spacing,
    );
    if (!crowded) chosen.push(candidate);
  }
  return chosen.map(({ column, row }) => ({
    x: (column + 0.5) / width,
    y: 1 - (row + 0.5) / height,
  }));
}

function readPeaks(art: HTMLImageElement): Peak[] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(art.naturalWidth / 4);
  canvas.height = Math.round(art.naturalHeight / 4);
  const context = canvas.getContext('2d');
  if (!context) return [];
  context.drawImage(art, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return findPeaks(data, canvas.width, canvas.height);
}

interface Flare {
  x: number;
  y: number;
  size: number;
  glow: number;
}

export interface Sparkles {
  /** Four numbers per slot for the shader: x, y, size, brightness. */
  readonly uniforms: Float32Array;
  /** Whether anything is alight or about to be. */
  active: () => boolean;
  /** Call when the light has moved or changed. */
  catchLight: () => void;
  /** A few flares across the word as the gold settles. */
  finale: () => void;
  destroy: () => void;
}

export function createSparkles(
  art: HTMLImageElement,
  artwork: HTMLElement,
  light: LightState,
  onUpdate: () => void,
): Sparkles {
  const aspect = art.naturalHeight / art.naturalWidth;
  const peaks = readPeaks(art).map((peak) => {
    const angle = Math.random() * Math.PI * 2;
    const offset = Math.random() * SPARKLE.catchOffset;
    return {
      ...peak,
      catchX: peak.x + Math.cos(angle) * offset,
      catchY: peak.y + (Math.sin(angle) * offset) / aspect,
      readyAt: 0,
    };
  });
  type LivePeak = (typeof peaks)[number];

  const uniforms = new Float32Array(SPARKLE.slots * 4);
  const flares: Flare[] = Array.from({ length: SPARKLE.slots }, () => ({
    x: 0,
    y: 0,
    size: 1,
    glow: 0,
  }));
  const running = new Map<Flare, gsap.core.Timeline>();
  let nextAt = 0;
  let linger: gsap.core.Tween | null = null;
  let finale: gsap.core.Timeline | null = null;

  const distance = (x: number, y: number) =>
    Math.hypot(x - light.lightX, (y - light.lightY) * aspect);

  const changed = () => {
    flares.forEach(({ x, y, size, glow }, slot) => {
      uniforms.set([x, y, size, glow], slot * 4);
    });
    onUpdate();
  };

  const ignite = (peak: LivePeak, great = Math.random() < SPARKLE.greatChance) => {
    const now = gsap.ticker.time;
    const flare = flares.find((candidate) => !running.has(candidate));
    if (!flare || now < nextAt || now < peak.readyAt) return;
    nextAt = now + SPARKLE.gap;
    peak.readyAt = now + SPARKLE.recovery;

    const reach = great ? SPARKLE.greatSize : gsap.utils.random(...SPARKLE.size);
    flare.x = peak.x;
    flare.y = peak.y;
    flare.size = reach / Math.max(artwork.clientWidth, 1);
    const timeline = gsap
      .timeline({
        onUpdate: changed,
        onComplete: () => {
          running.delete(flare);
          changed();
        },
      })
      .to(flare, { glow: 1, duration: 0.13, ease: 'power2.out' })
      .to(flare, { glow: 0, duration: great ? 1.15 : 0.75, ease: 'power2.inOut' });
    running.set(flare, timeline);
  };

  const scheduleLinger = () => {
    linger = gsap.delayedCall(gsap.utils.random(...SPARKLE.lingerSeconds), () => {
      linger = null;
      if (light.lightStrength < 0.5) return;
      const near = peaks.filter((peak) => distance(peak.x, peak.y) < SPARKLE.lingerReach);
      if (near.length > 0) ignite(gsap.utils.random(near));
      scheduleLinger();
    });
  };

  return {
    uniforms,
    active: () => running.size > 0 || finale !== null,
    catchLight() {
      if (light.lightStrength < 0.5) return;
      if (!linger) scheduleLinger();
      for (const peak of peaks) {
        if (distance(peak.catchX, peak.catchY) < SPARKLE.catchRadius) ignite(peak);
      }
    },
    finale() {
      if (peaks.length === 0) return;
      finale = gsap.timeline({
        onComplete: () => {
          finale = null;
        },
      });
      // Left to right, with the great one last.
      [0.16, 0.5, 0.84].forEach((x, index) => {
        finale?.call(
          () => {
            const nearest = peaks.reduce((best, peak) =>
              Math.abs(peak.x - x) < Math.abs(best.x - x) ? peak : best,
            );
            ignite(nearest, index === 2);
          },
          undefined,
          0.05 + index * 0.24,
        );
      });
    },
    destroy() {
      linger?.kill();
      finale?.kill();
      finale = null;
      for (const timeline of running.values()) timeline.kill();
      running.clear();
    },
  };
}
