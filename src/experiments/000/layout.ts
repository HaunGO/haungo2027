import { LETTER_ORDER, type LetterId } from './letterOrder';

export const CAPITALS = ['H', 'A', 'U', 'N', 'G', 'O'] as const;
export const TLD = ['dot', 'n', 'e', 't'] as const;

/** Gap between ink boxes in the open, normally tracked pose, in SVG user units. */
export const OPEN_GAP = 12;

/**
 * Per-letter open x, in SVG user units, added after the automatic spacing.
 * Positive moves that letter right. Slide still interpolates from this pose to the lockup.
 */
export const OPEN_X: Record<LetterId, number> = {
  H: 0,
  A: 0,
  U: -8,
  N: -8,
  G: -8,
  O: -8,
  dot: -8,
  n: -8,
  e: -8,
  t: -8,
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

function rowLeft(boxes: readonly LetterBox[]): number {
  return Math.min(...boxes.map((box) => box.x));
}

function rowRight(boxes: readonly LetterBox[]): number {
  return Math.max(...boxes.map((box) => box.x + box.width));
}

function placeRow(
  ids: readonly LetterId[],
  boxes: Record<LetterId, LetterBox>,
  startX: number,
  gap: number,
): Partial<Record<LetterId, number>> {
  const offsets: Partial<Record<LetterId, number>> = {};
  let cursor = startX;
  for (const id of ids) {
    const box = boxes[id];
    offsets[id] = cursor - box.x;
    cursor += box.width + gap;
  }
  return offsets;
}

/**
 * Horizontal offsets that open the overlapped lockup into normally spaced type.
 * HAUNGO stays centered on its rest pose; `.net` stays right-aligned under it.
 * Every glyph, including n, e and t, takes its own place in that open row.
 */
export function openOffsets(
  boxes: Record<LetterId, LetterBox>,
  gap: number = OPEN_GAP,
): Record<LetterId, number> {
  const capitals = CAPITALS.map((id) => boxes[id]);
  const tld = TLD.map((id) => boxes[id]);
  const restCenter = (rowLeft(capitals) + rowRight(capitals)) / 2;
  const openCapWidth = rowWidth(capitals, gap);
  const capitalStart = restCenter - openCapWidth / 2;
  const capitalOffsets = placeRow(CAPITALS, boxes, capitalStart, gap);

  const openTldWidth = rowWidth(tld, gap);
  const tldStart = capitalStart + openCapWidth - openTldWidth;
  const tldOffsets = placeRow(TLD, boxes, tldStart, gap);

  return Object.fromEntries(
    LETTER_ORDER.map((id) => [id, (capitalOffsets[id] ?? tldOffsets[id] ?? 0) + OPEN_X[id]]),
  ) as Record<LetterId, number>;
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
