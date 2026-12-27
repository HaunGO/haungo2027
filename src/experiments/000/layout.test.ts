import { describe, expect, it } from 'vitest';
import { fitOpenGap, OPEN_X, openOffsets, type LetterBox } from './layout';
import { LETTER_ORDER, type LetterId } from './letterOrder';

function box(x: number, width: number): LetterBox {
  return { x, y: 0, width, height: 10 };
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

describe('Start open layout', () => {
  it('opens every glyph, including n, e and t, and keeps .net on the right', () => {
    const offsets = openOffsets(overlapped, 8);
    const openLeft = (id: LetterId) => overlapped[id].x + offsets[id];
    const openRight = (id: LetterId) => openLeft(id) + overlapped[id].width;

    expect(openLeft('A') - openRight('H')).toBeCloseTo(8);
    expect(openLeft('G') - openRight('N')).toBeCloseTo(8);
    expect(openLeft('O') - openRight('G')).toBeCloseTo(8);
    expect(openLeft('n') - openRight('dot')).toBeCloseTo(8);
    expect(openLeft('e') - openRight('n')).toBeCloseTo(8);
    expect(openLeft('t') - openRight('e')).toBeCloseTo(8);
    expect(openRight('t')).toBeCloseTo(openRight('O'));
    expect(LETTER_ORDER.every((id) => Number.isFinite(offsets[id]))).toBe(true);
  });

  it('adds each letter open x tweak on top of the automatic spacing', () => {
    const offsets = openOffsets(overlapped, 8);
    const openLeft = (id: LetterId) => overlapped[id].x + offsets[id];
    const openRight = (id: LetterId) => openLeft(id) + overlapped[id].width;

    expect(openLeft('U') - openRight('A')).toBeCloseTo(8 + OPEN_X.U - OPEN_X.A);
    expect(openLeft('N') - openRight('U')).toBeCloseTo(8 + OPEN_X.N - OPEN_X.U);
    expect(openRight('t')).toBeCloseTo(openRight('O'));
  });

  it('shrinks the open gap when the word would overflow', () => {
    expect(fitOpenGap(overlapped, 400, 10)).toBe(10);
    expect(fitOpenGap(overlapped, 268, 10)).toBe(4);
    expect(fitOpenGap(overlapped, 248, 10)).toBe(0);
  });
});
