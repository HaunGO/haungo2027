/** Tuning for 007. Starting points from the handoff, adjusted by trying it in the browser. */
export const TUNE = {
  /** Seconds for the parallax target to catch the pointer. */
  parallaxDamping: 0.24,
  /** How long a full swing takes, and how far the blade turns. */
  swingSeconds: 0.42,
  swingArc: 150,
  /** Blade-tip samples kept for a trail, and how long each one lives. */
  trailSamples: 18,
  trailLife: 0.36,
  /** Extra reach, in stage pixels, around each tile for a sword contact. */
  hitPadding: 10,
  /** How far, in pixels per second, a pointer must flick to count as a swing. */
  flickSpeed: 900,
} as const;

/** Furthest each plane slides, in pixels, as it is sized. */
export const DEPTH = {
  sky: 4,
  mountains: 12,
  ridges: 22,
  valley: 36,
  foreground: 56,
  title: 3,
} as const;

export type PlaneName = keyof typeof DEPTH;
