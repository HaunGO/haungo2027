import type { Piece } from './types';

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
  readonly previous: Piece | undefined;
  readonly next: Piece | undefined;
  /** Published pieces other than the current one; Random is hidden when empty. */
  readonly shufflePool: readonly Piece[];
  readonly replay: boolean;
  readonly sound: boolean;
}

/**
 * Decides which piece controls apply.
 * Previous and Next walk `sequence` in catalogue order and stop at the ends.
 * Random, random entry and the Gallery stay on published pieces only. The Archive lists every piece. The Lab lists unfinished pieces.
 */
export function getControlState(
  published: readonly Piece[],
  current: Piece,
  sequence: readonly Piece[] = published,
): ControlState {
  const index = sequence.findIndex((piece) => piece.slug === current.slug);
  return {
    previous: index > 0 ? sequence[index - 1] : undefined,
    next: index >= 0 && index < sequence.length - 1 ? sequence[index + 1] : undefined,
    shufflePool: published.filter((piece) => piece.slug !== current.slug),
    replay: current.capabilities.intro,
    sound: current.capabilities.audio,
  };
}
