import { describe, expect, it } from 'vitest';
import {
  CAPITALS,
  fitOpenGap,
  OPEN_GAP,
  openOffsets,
  START_POSITION,
  type LetterBox,
} from './layout';
import { LETTER_ORDER, type LetterId } from './letterOrder';

function box(x: number, width: number, y = 0): LetterBox {
  return { x, y, width, height: 10 };
}

const overlapped = {
  H: box(0, 40),
  A: box(28, 40),
  U: box(56, 40),
  N: box(84, 40),
  G: box(112, 44),
  O: box(144, 44),
  dot: box(120, 12),
  n: box(136, 28),
  e: box(158, 26),
  t: box(178, 22),
} as Record<LetterId, LetterBox>;

/** Ink boxes of the real lockup capitals. */
const lockup: Record<LetterId, LetterBox> = {
  ...overlapped,
  H: box(0, 108.25, 2.44),
  A: box(69.38, 104.06, 1.19),
  U: box(136.45, 102.88, 2.44),
  N: box(201.77, 104.37, 2.44),
  G: box(273.49, 98.63, 0.06),
  O: box(338.47, 96.06, 0),
};

describe('Start open layout', () => {
  it('opens every glyph, including n, e and t, and keeps .net on the right', () => {
    const offsets = openOffsets(overlapped, 8);
    const openLeft = (id: LetterId) => overlapped[id].x + offsets[id].x;
    const openRight = (id: LetterId) => openLeft(id) + overlapped[id].width;

    expect(openLeft('n') - openRight('dot')).toBeCloseTo(8);
    expect(openLeft('e') - openRight('n')).toBeCloseTo(8);
    expect(openLeft('t') - openRight('e')).toBeCloseTo(8);
    expect(openRight('t')).toBeCloseTo(openRight('O'));
    expect(LETTER_ORDER.every((id) => Number.isFinite(offsets[id].x))).toBe(true);
  });

  it('places each capital at its own start position', () => {
    const offsets = openOffsets(lockup);
    for (const id of CAPITALS) {
      expect(lockup[id].x + offsets[id].x).toBeCloseTo(START_POSITION[id].x);
      expect(lockup[id].y + offsets[id].y).toBeCloseTo(START_POSITION[id].y);
    }
  });

  it('moves one capital without moving the others', () => {
    const before = openOffsets(lockup);
    const after = openOffsets(lockup, OPEN_GAP, { ...START_POSITION, U: { x: 100, y: 20 } });
    expect(lockup.U.x + after.U.x).toBeCloseTo(100);
    expect(lockup.U.y + after.U.y).toBeCloseTo(20);
    for (const id of CAPITALS.filter((capital) => capital !== 'U')) {
      expect(after[id]).toEqual(before[id]);
    }
  });

  it('starts A and U tighter than the other capitals and ends them overlapped', () => {
    const space = (left: (typeof CAPITALS)[number], right: (typeof CAPITALS)[number]) =>
      START_POSITION[right].x - (START_POSITION[left].x + lockup[left].width);
    const au = space('A', 'U');
    for (const [left, right] of [
      ['H', 'A'],
      ['U', 'N'],
      ['N', 'G'],
      ['G', 'O'],
    ] as const) {
      expect(space(left, right)).toBeGreaterThan(0);
      expect(au).toBeLessThan(space(left, right));
    }
    const rest = lockup.U.x - (lockup.A.x + lockup.A.width);
    expect(rest).toBeLessThan(au);
  });

  it('shrinks the open gap when the word would overflow', () => {
    expect(fitOpenGap(overlapped, 400, 10)).toBe(10);
    expect(fitOpenGap(overlapped, 268, 10)).toBe(4);
    expect(fitOpenGap(overlapped, 248, 10)).toBe(0);
  });
});
