import type { Experiment } from './types';

/** Picks at random from `pool`, avoiding `avoidSlug` whenever anything else is available. */
export function pickRandom<T extends { readonly slug: string }>(
  pool: readonly T[],
  avoidSlug?: string,
  random: () => number = Math.random,
): T | undefined {
  const others = pool.filter((item) => item.slug !== avoidSlug);
  const candidates = others.length > 0 ? others : pool;
  return candidates[Math.floor(random() * candidates.length)];
}

export interface ControlState {
  readonly previous: Experiment | undefined;
  readonly next: Experiment | undefined;
  /** Published experiments other than the current one; Shuffle is hidden when empty. */
  readonly shufflePool: readonly Experiment[];
  readonly replay: boolean;
  readonly sound: boolean;
}

/**
 * Decides which experiment controls apply.
 * Previous and Next walk `sequence` in catalogue order and stop at the ends.
 * Shuffle, random entry and the archive stay on published worlds only.
 */
export function getControlState(
  published: readonly Experiment[],
  current: Experiment,
  sequence: readonly Experiment[] = published,
): ControlState {
  const index = sequence.findIndex((experiment) => experiment.slug === current.slug);
  return {
    previous: index > 0 ? sequence[index - 1] : undefined,
    next: index >= 0 && index < sequence.length - 1 ? sequence[index + 1] : undefined,
    shufflePool: published.filter((experiment) => experiment.slug !== current.slug),
    replay: current.capabilities.intro,
    sound: current.capabilities.audio,
  };
}
