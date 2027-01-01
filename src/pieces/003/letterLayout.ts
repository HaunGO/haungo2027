/** Letter bounds in wordmark viewBox units (435×183), from SVG getBBox. */
export const LETTERS = [
  { id: 'H', clip: { x: 0, y: 2.44, width: 108.25, height: 88.69 } },
  { id: 'A', clip: { x: 69.38, y: 1.19, width: 104.06, height: 89.94 } },
  { id: 'U', clip: { x: 136.45, y: 2.44, width: 102.88, height: 91.13 } },
  { id: 'N', clip: { x: 201.77, y: 2.44, width: 104.37, height: 89.19 } },
  { id: 'G', clip: { x: 273.49, y: 0.06, width: 98.63, height: 93.5 } },
  { id: 'O', clip: { x: 338.47, y: 0, width: 96.06, height: 93.56 } },
  { id: 'dot', clip: { x: 258.01, y: 156.31, width: 24.69, height: 24.5 } },
  { id: 'n', clip: { x: 281.82, y: 117, width: 83.38, height: 63.69 } },
  { id: 'e', clip: { x: 343.73, y: 116.88, width: 66.38, height: 65.81 } },
  { id: 't', clip: { x: 384.38, y: 100, width: 50.13, height: 82.38 } },
] as const;

export type LetterId = (typeof LETTERS)[number]['id'];

export const LETTER_ORDER: LetterId[] = ['H', 'A', 'U', 'N', 'G', 'O', 'dot', 'n', 'e', 't'];

interface PxRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const LETTER_BY_ID = Object.fromEntries(LETTERS.map((entry) => [entry.id, entry])) as Record<
  LetterId,
  (typeof LETTERS)[number]
>;

function clipCenter(id: LetterId): { x: number; y: number } {
  const { clip } = LETTER_BY_ID[id];
  return {
    x: clip.x + clip.width / 2,
    y: clip.y + clip.height / 2,
  };
}

function clipRect(id: LetterId): PxRect {
  return { ...LETTER_BY_ID[id].clip };
}

/** Positive = separating gap; negative = overlap (touching capitals). */
function axisAlignedGap(a: PxRect, b: PxRect): number {
  const gapX = Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width));
  const gapY = Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height));
  if (gapX <= 0 && gapY <= 0) return -1;
  if (gapX <= 0) return gapY;
  if (gapY <= 0) return gapX;
  return Math.hypot(gapX, gapY);
}

function smooth01(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/** Rest-pose coupling from clip layout: overlap, gap, and center distance. */
export function neighborInfluence(dragged: LetterId, letter: LetterId): number {
  if (dragged === letter) return 1;

  const gap = axisAlignedGap(clipRect(dragged), clipRect(letter));
  if (gap < 0) return 0.48;

  const touchGap = 6;
  if (gap < touchGap) {
    return 0.4 + (1 - gap / touchGap) * 0.1;
  }

  const from = clipCenter(dragged);
  const to = clipCenter(letter);
  const centerDistance = Math.hypot(to.x - from.x, to.y - from.y);
  const influenceRadius = 115;
  const proximity = smooth01(1 - centerDistance / influenceRadius);
  return proximity * 0.5;
}

export function neighborPull(
  dragged: LetterId,
  offset: { x: number; y: number },
  letter: LetterId,
): { x: number; y: number } {
  if (dragged === letter) return offset;
  const strength = neighborInfluence(dragged, letter);
  if (strength <= 0) return { x: 0, y: 0 };
  return { x: offset.x * strength, y: offset.y * strength };
}
