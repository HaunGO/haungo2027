import { LETTER_ORDER, type LetterId } from './letterOrder';

export const CAPITALS = ['H', 'A', 'U', 'N', 'G', 'O'] as const;
export const TLD = ['dot', 'n', 'e', 't'] as const;

/** Gap between ink boxes in the open, normally tracked pose, in SVG user units. */
export const OPEN_GAP = 12;

export type CapitalId = (typeof CAPITALS)[number];

export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * Where each capital starts the intro: the top-left of its ink box, in the 435×183 wordmark grid.
 * The letter slides from here into its unchanged wordmark position.
 */
export const START_POSITION: Record<CapitalId, Point> = {
  H: { x: -100.86, y: 2.44 },
  A: { x: 2, y: 1.19 },
  U: { x: 87, y: 2.44 },
  N: { x: 192, y: 2.44 },
  G: { x: 345, y: 0.06 },
  O: { x: 440, y: 0 },
};

export interface LetterBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

function rowWidth(boxes: readonly LetterBox[], gap: number): number {
  return boxes.reduce((sum, box) => sum + box.width, 0) + gap * Math.max(0, boxes.length - 1);
}

/**
 * Offsets that move each glyph from the overlapped wordmark to its start position.
 * Capitals use `START_POSITION`; `.net` stays right-aligned under O.
 */
export function openOffsets(
  boxes: Record<LetterId, LetterBox>,
  gap: number = OPEN_GAP,
  starts: Record<CapitalId, Point> = START_POSITION,
): Record<LetterId, Point> {
  const offsets: Partial<Record<LetterId, Point>> = {};
  for (const id of CAPITALS) {
    offsets[id] = { x: starts[id].x - boxes[id].x, y: starts[id].y - boxes[id].y };
  }

  const tld = TLD.map((id) => boxes[id]);
  let cursor = starts.O.x + boxes.O.width - rowWidth(tld, gap);
  for (const id of TLD) {
    offsets[id] = { x: cursor - boxes[id].x, y: 0 };
    cursor += boxes[id].width + gap;
  }

  return Object.fromEntries(
    LETTER_ORDER.map((id) => [id, offsets[id] ?? { x: 0, y: 0 }]),
  ) as Record<LetterId, Point>;
}

function fittedGap(ink: number, slots: number, maxWidth: number, preferred: number): number {
  if (slots <= 0) return 0;
  return Math.max(0, Math.min(preferred, (maxWidth - ink) / slots));
}

/** Largest gap that keeps both open rows inside `maxWidth` user units. */
export function fitOpenGap(
  boxes: Record<LetterId, LetterBox>,
  maxWidth: number,
  preferred: number = OPEN_GAP,
): number {
  const capitalInk = CAPITALS.reduce((sum, id) => sum + boxes[id].width, 0);
  const tldInk = TLD.reduce((sum, id) => sum + boxes[id].width, 0);
  return Math.min(
    fittedGap(capitalInk, CAPITALS.length - 1, maxWidth, preferred),
    fittedGap(tldInk, TLD.length - 1, maxWidth, preferred),
  );
}
