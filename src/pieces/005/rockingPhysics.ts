/**
 * Measured rocking-chair physics & four-act choreography for 005 Rocking Red.
 *
 * Derived from frame-by-frame analysis of rocking-red.mp4 (21.833s, 30fps):
 * - Dominant rocking period T ≈ 1.48s in close-up (2.5–10.5s), shortening slightly
 *   to T ≈ 1.36s as swing amplitude damps down (15.5–21.5s), matching a rolling-runner
 *   bentwood rocker.
 * - Right/left tilt peaks repeat every ~0.72s half-cycle.
 * - Camera pulls back left between 11.0s and 16.0s while rocking momentum damps down.
 */

/** Full rocking-red.mp4 duration on disk. */
export const VIDEO_SOURCE_DURATION = 21.833;

/** Skip this many seconds of head footage (garage lead-in). */
export const VIDEO_TRIM_START = 1;

/** Measured rocking period in seconds (close-up and damped tail). */
export const ROCK_PERIOD_EARLY = 1.48;
export const ROCK_PERIOD_LATE = 1.36;
export const ROCK_PHASE_OFFSET = -2.15;

/** Four-act choreography timestamps (seconds after {@link VIDEO_TRIM_START}). */
export const ACT_TIMING = {
  videoFadeInStart: 0,
  videoFadeInEnd: 1.15,
  swirlStart: 2.0,
  pullbackStart: 6.2,
  pullbackEnd: 10.0,
  /** Letters start a short beat after the last swoop finishes drawing (about 5.3). */
  resolveStart: 5.6,
  resolveEnd: 9.6,
  /** Video starts a slow fade under the last swoops and reaches black just after the letters land. */
  videoFadeOutStart: 4.2,
  videoFadeOutEnd: 10.2,
} as const;

/** True sRGB palette sampled from tone-mapped keyframes of rocking-red.mp4. */
export const ROCKING_PALETTE = {
  crimsonVivid: '#c63b42',
  crimsonMid: '#aa484d',
  oxblood: '#66282c',
  honeyWood: '#cc8f54',
  warmOchre: '#b67d57',
  creamHighlight: '#ece0cf',
  goldPlate: '#f0b93a',
  goldPlateRim: '#ffdc60',
  nightVoid: '#0c0d0f',
} as const;

export type ChoreographyAct = 'rock' | 'swirl' | 'resolve' | 'rest';

export interface RockingSample {
  readonly time: number;
  readonly act: ChoreographyAct;
  /** Pitch angle in radians (+ tilts right, - tilts left). */
  readonly angleRad: number;
  /** Pitch angle in degrees. */
  readonly angleDeg: number;
  /** Instantaneous angular velocity in rad/s. */
  readonly angularVelocity: number;
  /** Normalized rocking phase in [-1, 1]. */
  readonly normalizedOsc: number;
  /** Rolling contact-point horizontal shift normalized in [-1, 1]. */
  readonly rollShift: number;
  /** Amplitude envelope in [0, 1]. */
  readonly envelope: number;
  /** Camera pull-back progress [0, 1] across 11–16s. */
  readonly pullback: number;
  /** Global resolve progress [0, 1] across 12–17.5s. */
  readonly resolveProgress: number;
  /** Footage layer opacity [0, 1]: fade in at open, fade to black as letters resolve. */
  readonly videoOpacity: number;
  /** Overall logo visibility [0, 1]. */
  readonly logoOpacity: number;
}

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) ** 3;
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

/**
 * Staggered peel progress for item `index` of `total` during the resolve window.
 * Ensures strokes and letters peel naturally one after another rather than all at once.
 */
export function staggeredPeel(
  resolveProgress: number,
  index: number,
  total: number,
  spread = 0.48,
): number {
  if (total <= 1) return easeInOutCubic(resolveProgress);
  const frac = index / (total - 1);
  const start = frac * spread;
  const span = Math.max(0.18, 1 - spread);
  return easeInOutCubic((resolveProgress - start) / span);
}

/** Instantaneous rocking phase integral accounting for slight period shortening as amplitude damps. */
function integratedPhase(t: number): number {
  const w0 = (2 * Math.PI) / ROCK_PERIOD_EARLY;
  const w1 = (2 * Math.PI) / ROCK_PERIOD_LATE;
  const blend = smoothstep(10.5, 18.0, t);
  const wEff = w0 + (w1 - w0) * 0.5 * blend;
  return wEff * t + ROCK_PHASE_OFFSET;
}

/**
 * Maps file playback time (seconds into rocking-red.mp4) to trimmed experience time.
 */
export function experienceTimeFromPlayback(fileTime: number): number {
  return Math.max(0, fileTime - VIDEO_TRIM_START);
}

/** Samples rocking at file playback time `fileTime` (seconds into rocking-red.mp4). */
export function sampleRockingState(fileTime: number): RockingSample {
  const playback = Math.max(0, fileTime);
  const time = experienceTimeFromPlayback(playback);
  const pullback = smoothstep(ACT_TIMING.pullbackStart, ACT_TIMING.pullbackEnd, time);

  // Amplitude builds gently in early close-up, peaks around 7–13s (~10.5°), then damps smoothly.
  const buildUp = 0.55 + 0.45 * smoothstep(0.5, 7.5, playback);
  const damping = Math.exp(-0.145 * Math.max(0, playback - 13.5));
  const envelope = clamp01(buildUp * damping);

  const phase = integratedPhase(playback);
  const wNow =
    (2 * Math.PI) / (ROCK_PERIOD_EARLY + (ROCK_PERIOD_LATE - ROCK_PERIOD_EARLY) * pullback);

  const maxAngleDeg = 10.6;
  const angleDeg = maxAngleDeg * envelope * Math.cos(phase);
  const angleRad = (angleDeg * Math.PI) / 180;
  const angularVelocity = -((maxAngleDeg * Math.PI) / 180) * envelope * wNow * Math.sin(phase);
  const normalizedOsc = envelope * Math.cos(phase);
  // Rolling rocker translates slightly in phase with pitch angle along the slatted table.
  const rollShift = normalizedOsc;

  const resolveProgress = clamp01(
    (time - ACT_TIMING.resolveStart) / (ACT_TIMING.resolveEnd - ACT_TIMING.resolveStart),
  );
  const videoFadeIn = smoothstep(ACT_TIMING.videoFadeInStart, ACT_TIMING.videoFadeInEnd, time);
  const videoFadeOut =
    1 - smoothstep(ACT_TIMING.videoFadeOutStart, ACT_TIMING.videoFadeOutEnd, time);
  const videoOpacity = videoFadeIn * videoFadeOut;
  const logoOpacity = smoothstep(0.02, 0.42, resolveProgress);

  let act: ChoreographyAct = 'rock';
  if (time >= ACT_TIMING.resolveEnd) {
    act = 'rest';
  } else if (time >= ACT_TIMING.resolveStart) {
    act = 'resolve';
  } else if (time >= ACT_TIMING.swirlStart) {
    act = 'swirl';
  }

  return {
    time,
    act,
    angleRad,
    angleDeg,
    angularVelocity,
    normalizedOsc,
    rollShift,
    envelope,
    pullback,
    resolveProgress,
    videoOpacity,
    logoOpacity,
  };
}

/** The mark's rock: one tilt in radians, and its speed. */
export interface Rock {
  readonly angle: number;
  readonly velocity: number;
}

/** Where a hand is holding the mark, and how fast that hand is moving it. */
export interface Grip {
  readonly angle: number;
  readonly velocity: number;
}

export const LEVEL: Rock = { angle: 0, velocity: 0 };

const DEG = Math.PI / 180;
const FASTEST_HAND = 110 * DEG;

/** The tilt a hand asks for: level at the middle of the stage, `reach` at either edge. */
export function gripAngle(across: number, reach: number): number {
  return reach * Math.sin((Math.max(-1, Math.min(1, across)) * Math.PI) / 2);
}

/**
 * One spring. Held, it pulls the mark to the hand and matches the hand's speed. Let go, it pulls
 * back to level at the chair's own 1.44s period, so a harder throw swings wider. Past `limit` the
 * rocker runs out of curve and pushes back.
 */
export function stepRock(
  { angle, velocity }: Rock,
  dt: number,
  grip: Grip | null,
  limit: number,
): Rock {
  const omega = grip ? 7 : (2 * Math.PI) / 1.44;
  const damping = grip ? 0.6 : 0.09;
  const hand = Math.max(-FASTEST_HAND, Math.min(FASTEST_HAND, grip?.velocity ?? 0));
  const past = angle - Math.max(-limit, Math.min(limit, angle));
  const force =
    omega * omega * ((grip?.angle ?? 0) - angle) +
    2 * damping * omega * (hand - velocity) -
    180 * past;
  const speed = velocity + force * dt;
  return { angle: angle + speed * dt, velocity: speed };
}
