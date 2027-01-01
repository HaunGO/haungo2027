import { ASSEMBLY_START } from './letterLayout';

/** Interactive letter order for the Georgia wordmark (dot is separate from net). */
export const TYPO_LETTER_ORDER = ['H', 'A', 'U', 'N', 'G', 'O', 'dot', 'net'] as const;

export type TypoLetterId = (typeof TYPO_LETTER_ORDER)[number];

const SCALE = 0.34;

function scaleStart(id: keyof typeof ASSEMBLY_START) {
  const start = ASSEMBLY_START[id];
  return {
    x: start.x * SCALE,
    y: start.y * SCALE,
    rotation: start.rotation,
  };
}

/** Scatter positions for the soft elastic intro (pixels in the wordmark plane). */
export const TYPO_ASSEMBLY_START: Record<TypoLetterId, { x: number; y: number; rotation: number }> =
  {
    H: scaleStart('H'),
    A: scaleStart('A'),
    U: scaleStart('U'),
    N: scaleStart('N'),
    G: scaleStart('G'),
    O: scaleStart('O'),
    dot: scaleStart('dot'),
    net: scaleStart('n'),
  };

export function neighborPull(
  dragged: TypoLetterId,
  offset: { x: number; y: number },
  letter: TypoLetterId,
): { x: number; y: number } {
  const i = TYPO_LETTER_ORDER.indexOf(dragged);
  const j = TYPO_LETTER_ORDER.indexOf(letter);
  const distance = Math.abs(i - j);
  if (distance === 0) return offset;
  const falloff = distance === 1 ? 0.45 : distance === 2 ? 0.22 : 0.1;
  return { x: offset.x * falloff, y: offset.y * falloff };
}
