import { describe, expect, it } from 'vitest';
import { neighborInfluence, neighborPull, type LetterId } from './letterLayout';

describe('spatial neighbor influence', () => {
  it('pulls .net harder than the capital O when dragging the dot', () => {
    const offset = { x: 40, y: 0 };
    const pullO = neighborPull('dot', offset, 'O');
    const pullN = neighborPull('dot', offset, 'n');
    expect(Math.hypot(pullN.x, pullN.y)).toBeGreaterThan(Math.hypot(pullO.x, pullO.y));
  });

  it('couples overlapping capitals more than distant tld letters', () => {
    expect(neighborInfluence('H', 'A')).toBeGreaterThan(neighborInfluence('H', 't'));
  });

  it('returns full offset for the dragged glyph only through identity check in pull', () => {
    const offset = { x: 10, y: 5 };
    expect(neighborPull('G', offset, 'G')).toEqual(offset);
  });

  it('scales pull by influence', () => {
    const offset = { x: 100, y: 0 };
    const target: LetterId = 'n';
    const influence = neighborInfluence('dot', target);
    const pull = neighborPull('dot', offset, target);
    expect(pull.x).toBeCloseTo(offset.x * influence, 5);
    expect(pull.y).toBeCloseTo(offset.y * influence, 5);
  });
});
