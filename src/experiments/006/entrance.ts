import gsap from 'gsap';

/** Artwork pixel size of the approved gilded reference. */
export const ARTWORK = { width: 1836, height: 856 } as const;

/** Shape of the pour, in units of the whole journey from the foot of the H (0) to the dot (1). */
export const FLOW = {
  /** How far a stroke's centreline runs ahead of its edges. */
  lead: 0.46,
  /** How much later the engraved recesses fill than the raised ornament. */
  relief: 0.035,
  /** Softness of the advancing edge. */
  feather: 0.022,
  /** How quickly the metal cools behind the front. */
  cooling: 0.06,
  /** How far the front lights the bare metal ahead of it. */
  spill: 0.05,
} as const;

export const TIMING = {
  pourStart: 0.25,
  pourDuration: 3.9,
  glintStart: 3.3,
  glintDuration: 1.25,
} as const;

/** Far enough past the dot that the last metal has fully filled and cooled. */
export const POUR_END = 1 + FLOW.relief + FLOW.feather + FLOW.cooling * 5;

export interface EntranceState {
  /** Position of the front along the journey. */
  pour: number;
  /** Position of the finishing glint along the same journey. */
  glint: number;
  glintStrength: number;
}

export function initialEntrance(): EntranceState {
  return { pour: -FLOW.feather, glint: -0.2, glintStrength: 0 };
}

/** One pour through the whole wordmark, then a glint that retraces its path. */
export function createEntrance(
  state: EntranceState,
  callbacks: { onUpdate: () => void; onComplete: () => void },
): gsap.core.Timeline {
  const { pourStart, pourDuration, glintStart, glintDuration } = TIMING;
  return gsap
    .timeline(callbacks)
    .to(state, { pour: POUR_END, duration: pourDuration, ease: 'sine.in' }, pourStart)
    .to(state, { glint: 1.2, duration: glintDuration, ease: 'sine.inOut' }, glintStart)
    .to(
      state,
      { glintStrength: 1, duration: glintDuration / 2, ease: 'sine.out', yoyo: true, repeat: 1 },
      glintStart,
    );
}
