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

/** Decides which experiment controls apply. Lab experiments sit outside the Previous/Next loop. */
export function getControlState(
  published: readonly Experiment[],
  current: Experiment,
): ControlState {
  const index = published.findIndex((experiment) => experiment.slug === current.slug);
  const inLoop = index >= 0 && published.length > 1;
  const count = published.length;
  return {
    previous: inLoop ? published[(index - 1 + count) % count] : undefined,
    next: inLoop ? published[(index + 1) % count] : undefined,
    shufflePool: published.filter((experiment) => experiment.slug !== current.slug),
    replay: current.capabilities.intro,
    sound: current.capabilities.audio,
  };
}
