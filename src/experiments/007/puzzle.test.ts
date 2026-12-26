import { describe, expect, it } from 'vitest';
import { activate, createRound, frontError, STEP, strike, tick, touch } from './puzzle';

describe('frontError', () => {
  it('measures the shortest turn back to flat', () => {
    expect(frontError(0)).toBe(0);
    expect(frontError(345)).toBe(15);
    expect(frontError(-20)).toBe(20);
    expect(frontError(180)).toBe(180);
    expect(frontError(720)).toBe(0);
  });
});

describe('the tile puzzle', () => {
  it('does not count the flat opening pose as solved', () => {
    const round = createRound();
    expect(round.phase).toBe('idle');
    expect(round.tiles.top.angle).toBe(0);
  });

  it('starts every tile spinning from an unaligned angle', () => {
    const round = activate(createRound(), false);
    expect(round.phase).toBe('active');
    for (const tile of Object.values(round.tiles)) {
      expect(tile.phase).toBe('spinning');
      expect(frontError(tile.angle)).toBeGreaterThan(15);
    }
  });

  it('locks a tile stopped within the tolerance, and leaves a far stop off angle', () => {
    let round = activate(createRound(), false);
    round = { ...round, tiles: { ...round.tiles, top: { phase: 'spinning', angle: 350 } } };
    round = touch(round, 'top', false);
    expect(round.tiles.top).toEqual({ phase: 'aligned', angle: 0 });

    round = { ...round, tiles: { ...round.tiles, left: { phase: 'spinning', angle: 180 } } };
    round = touch(round, 'left', false);
    expect(round.tiles.left.phase).toBe('stopped');
    expect(round.phase).toBe('active');
  });

  it('lets a stopped tile spin again, and solves only when all three are flat', () => {
    let round = activate(createRound(), false);
    round = { ...round, tiles: { ...round.tiles, left: { phase: 'spinning', angle: 100 } } };
    round = touch(round, 'left', false);
    round = touch(round, 'left', false);
    expect(round.tiles.left.phase).toBe('spinning');

    for (const id of ['top', 'left', 'right'] as const) {
      round = { ...round, tiles: { ...round.tiles, [id]: { phase: 'spinning', angle: 4 } } };
      round = touch(round, id, false);
    }
    expect(round.phase).toBe('solved');
  });

  it('turns tiles in steps when motion is reduced, with no timing', () => {
    let round = touch(createRound(), 'top', true);
    expect(round.tiles.top.phase).toBe('stopped');
    const steps = round.tiles.top.angle / STEP;
    expect(Number.isInteger(steps)).toBe(true);
    for (let i = 0; i < 20 && round.tiles.top.phase !== 'aligned'; i += 1) {
      round = touch(round, 'top', true);
    }
    expect(round.tiles.top).toEqual({ phase: 'aligned', angle: 0 });
  });

  it('ignores a sword strike on a tile that is already stopped', () => {
    let round = activate(createRound(), false);
    round = { ...round, tiles: { ...round.tiles, right: { phase: 'stopped', angle: 80 } } };
    expect(strike(round, 'right', false).tiles.right.phase).toBe('stopped');
  });

  it('does not spin after the round is solved', () => {
    const solved = { ...createRound(), phase: 'solved' as const };
    expect(tick(solved, 1)).toBe(solved);
  });
});
