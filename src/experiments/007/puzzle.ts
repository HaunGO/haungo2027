/**
 * The three-tile puzzle, as plain data. Angles are degrees of `rotateY`; 0 is flat and
 * face-forward. The round only counts once it has been activated, so the flat opening pose
 * never solves it.
 */

export const TILE_IDS = ['top', 'left', 'right'] as const;
export type TileId = (typeof TILE_IDS)[number];

export type TilePhase = 'ready' | 'spinning' | 'stopped' | 'aligned';
export type RoundPhase = 'idle' | 'active' | 'solved';

export interface Tile {
  readonly phase: TilePhase;
  readonly angle: number;
}

export interface Round {
  readonly phase: RoundPhase;
  readonly tiles: Readonly<Record<TileId, Tile>>;
}

export const TOLERANCE = 15;
/** Degrees per second. The left tile turns the other way. */
export const SPEEDS: Readonly<Record<TileId, number>> = { top: 65, left: -90, right: 110 };
/** With reduced motion, each activation turns a tile this far instead of spinning it. */
export const STEP = 30;

/** Starting angles once a round begins, so none of the tiles is already aligned. */
const START: Readonly<Record<TileId, number>> = { top: 48, left: -72, right: 126 };
/** Reduced-motion starts, each a whole number of steps away from flat. */
const STEP_START: Readonly<Record<TileId, number>> = { top: 60, left: 90, right: 120 };

export function createRound(): Round {
  return {
    phase: 'idle',
    tiles: {
      top: { phase: 'ready', angle: 0 },
      left: { phase: 'ready', angle: 0 },
      right: { phase: 'ready', angle: 0 },
    },
  };
}

/** Shortest distance from flat, in degrees, from 0 to 180. */
export function frontError(angle: number): number {
  const wrapped = ((angle % 360) + 360) % 360;
  return Math.min(wrapped, 360 - wrapped);
}

function withTiles(round: Round, tiles: Partial<Record<TileId, Tile>>): Round {
  return { ...round, tiles: { ...round.tiles, ...tiles } };
}

/** Begins a round. Does nothing if one is already under way or solved. */
export function activate(round: Round, reducedMotion: boolean): Round {
  if (round.phase !== 'idle') return round;
  const start = reducedMotion ? STEP_START : START;
  return {
    phase: 'active',
    tiles: {
      top: { phase: reducedMotion ? 'stopped' : 'spinning', angle: start.top },
      left: { phase: reducedMotion ? 'stopped' : 'spinning', angle: start.left },
      right: { phase: reducedMotion ? 'stopped' : 'spinning', angle: start.right },
    },
  };
}

/** Advances every spinning tile. */
export function tick(round: Round, seconds: number): Round {
  if (round.phase !== 'active') return round;
  let changed = false;
  const tiles = { ...round.tiles };
  for (const id of TILE_IDS) {
    const tile = tiles[id];
    if (tile.phase !== 'spinning') continue;
    tiles[id] = { phase: 'spinning', angle: tile.angle + SPEEDS[id] * seconds };
    changed = true;
  }
  return changed ? { ...round, tiles } : round;
}

function settle(round: Round, id: TileId, angle: number): Round {
  if (frontError(angle) <= TOLERANCE) {
    const aligned = withTiles(round, { [id]: { phase: 'aligned', angle: 0 } });
    const solved = TILE_IDS.every((tile) => aligned.tiles[tile].phase === 'aligned');
    return solved ? { ...aligned, phase: 'solved' } : aligned;
  }
  return withTiles(round, { [id]: { phase: 'stopped', angle } });
}

/**
 * One activation of a single tile: starts the round, stops a spinning tile where it is,
 * resumes a stopped one, or with reduced motion turns it one step.
 */
export function touch(round: Round, id: TileId, reducedMotion: boolean): Round {
  const started = activate(round, reducedMotion);
  if (started.phase !== 'active') return started;
  const tile = started.tiles[id];
  if (tile.phase === 'aligned') return started;
  if (reducedMotion) return settle(started, id, tile.angle + STEP);
  // The first touch only starts the round, so the tile the visitor chose keeps spinning.
  if (started !== round) return started;
  if (tile.phase === 'spinning') return settle(started, id, tile.angle);
  if (tile.phase === 'stopped') return withTiles(started, { [id]: { ...tile, phase: 'spinning' } });
  return started;
}

/** A sword contact: like a touch, except it never resumes a stopped tile on its own. */
export function strike(round: Round, id: TileId, reducedMotion: boolean): Round {
  const started = activate(round, reducedMotion);
  if (started.phase !== 'active') return started;
  const tile = started.tiles[id];
  if (tile.phase === 'aligned') return started;
  if (reducedMotion) return settle(started, id, tile.angle + STEP);
  if (started !== round) return started;
  if (tile.phase === 'spinning') return settle(started, id, tile.angle);
  return started;
}

export function tileLabel(id: TileId, tile: Tile): string {
  const name = id === 'top' ? 'Top crystal' : id === 'left' ? 'Left crystal' : 'Right crystal';
  switch (tile.phase) {
    case 'ready':
      return `${name}, still. Activate to start the puzzle.`;
    case 'spinning':
      return `${name}, spinning. Activate to stop it.`;
    case 'stopped':
      return `${name}, stopped off angle. Activate to turn it again.`;
    case 'aligned':
      return `${name}, aligned.`;
  }
}
