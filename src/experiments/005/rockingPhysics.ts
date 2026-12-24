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

export const VIDEO_DURATION = 21.833;

/** Measured rocking period in seconds (close-up and damped tail). */
export const ROCK_PERIOD_EARLY = 1.48;
export const ROCK_PERIOD_LATE = 1.36;
export const ROCK_OMEGA_NATURAL = (2 * Math.PI) / 1.44;
export const ROCK_PHASE_OFFSET = -2.15;

/** Four-act choreography timestamps (seconds of video playback). */
export const ACT_TIMING = {
  whisperStart: 3.1,
  swirlStart: 4.5,
  swirlFull: 6.2,
  pullbackStart: 11.0,
  resolveStart: 12.0,
  pullbackEnd: 16.0,
  resolveEnd: 17.5,
  videoFadeStart: 17.5,
  videoFadeEnd: 20.6,
} as const;

/** True sRGB palette sampled from tone-mapped keyframes of rocking-red.mp4. */
export const ROCKING_PALETTE = {
  crimsonVivid: '#c63b42',
  crimsonMid: '#aa484d',
  oxblood: '#66282c',
  honeyWood: '#cc8f54',
  warmOchre: '#b67d57',
  creamHighlight: '#ece0cf',
  draftingSage: '#7eb894',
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
  /** Subtle mathematical hairline whisper in late Act 1 [0, 1]. */
  readonly whisperWeight: number;
  /** Full swirl & geometry layer intensity [0, 1]. */
  readonly swirlWeight: number;
  /** Camera pull-back progress [0, 1] across 11–16s. */
  readonly pullback: number;
  /** Global resolve progress [0, 1] across 12–17.5s. */
  readonly resolveProgress: number;
  /** Video opacity [0, 1] fading out across 17.5–20.6s. */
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

/** Samples the measured damped-pendulum rocking state at playback time `t` (seconds). */
export function sampleRockingState(rawTime: number): RockingSample {
  const time = Math.max(0, rawTime);
  const pullback = smoothstep(ACT_TIMING.pullbackStart, ACT_TIMING.pullbackEnd, time);

  // Amplitude builds gently in early close-up, peaks around 7–13s (~10.5°), then damps smoothly.
  const buildUp = 0.55 + 0.45 * smoothstep(0.5, 7.5, time);
  const damping = Math.exp(-0.145 * Math.max(0, time - 13.5));
  const envelope = clamp01(buildUp * damping);

  const phase = integratedPhase(time);
  const wNow =
    (2 * Math.PI) / (ROCK_PERIOD_EARLY + (ROCK_PERIOD_LATE - ROCK_PERIOD_EARLY) * pullback);

  const maxAngleDeg = 10.6;
  const angleDeg = maxAngleDeg * envelope * Math.cos(phase);
  const angleRad = (angleDeg * Math.PI) / 180;
  const angularVelocity = -((maxAngleDeg * Math.PI) / 180) * envelope * wNow * Math.sin(phase);
  const normalizedOsc = envelope * Math.cos(phase);
  // Rolling rocker translates slightly in phase with pitch angle along the slatted table.
  const rollShift = normalizedOsc;

  const whisperWeight = smoothstep(ACT_TIMING.whisperStart, ACT_TIMING.swirlStart, time);
  const swirlIn = smoothstep(ACT_TIMING.swirlStart, ACT_TIMING.swirlFull, time);
  const resolveProgress = clamp01(
    (time - ACT_TIMING.resolveStart) / (ACT_TIMING.resolveEnd - ACT_TIMING.resolveStart),
  );
  // Swirls stay alive through resolve, tapering gently into ambient resting math hairlines.
  const swirlWeight = swirlIn * (1 - 0.72 * smoothstep(0.62, 1.0, resolveProgress));
  const videoOpacity = 1 - smoothstep(ACT_TIMING.videoFadeStart, ACT_TIMING.videoFadeEnd, time);
  const logoOpacity = smoothstep(0.06, 0.55, resolveProgress);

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
    whisperWeight,
    swirlWeight,
    pullback,
    resolveProgress,
    videoOpacity,
    logoOpacity,
  };
}

/** Interactive damped-pendulum state for Act 4 hover/drag/tap physics. */
export interface PendulumState {
  angle: number;
  velocity: number;
  shiftX: number;
  shiftVelX: number;
}

export function createPendulumState(): PendulumState {
  return { angle: 0, velocity: 0, shiftX: 0, shiftVelX: 0 };
}

/**
 * Advances the interactive damped-pendulum oscillator by `dt` seconds.
 * Uses the chair's natural frequency (T ≈ 1.44s) and wood-on-table damping ratio ζ = 0.15.
 */
export function stepPendulum(
  state: PendulumState,
  dt: number,
  externalTorque = 0,
  dampingRatio = 0.15,
): PendulumState {
  const clampedDt = Math.min(0.05, Math.max(0, dt));
  if (clampedDt === 0) return state;

  const w0 = ROCK_OMEGA_NATURAL;
  const accel = externalTorque - 2 * dampingRatio * w0 * state.velocity - w0 * w0 * state.angle;
  const velocity = state.velocity + accel * clampedDt;
  const angle = Math.max(-0.34, Math.min(0.34, state.angle + velocity * clampedDt));

  // Coupled horizontal rolling displacement proportional to angle
  const targetShift = angle * 115;
  const shiftAccel = (targetShift - state.shiftX) * 26 - state.shiftVelX * 6.5;
  const shiftVelX = state.shiftVelX + shiftAccel * clampedDt;
  const shiftX = state.shiftX + shiftVelX * clampedDt;

  return { angle, velocity, shiftX, shiftVelX };
}
