/** Letter clip regions in lockup viewBox units (980×430). Tuned with the hybrid parity pass. */
export const LETTERS = [
  { id: 'H', clip: { x: 48, y: 24, width: 118, height: 202 } },
  { id: 'A', clip: { x: 148, y: 24, width: 118, height: 202 } },
  { id: 'U', clip: { x: 248, y: 24, width: 118, height: 202 } },
  { id: 'N', clip: { x: 358, y: 24, width: 118, height: 202 } },
  { id: 'G', clip: { x: 468, y: 24, width: 142, height: 202 } },
  { id: 'O', clip: { x: 598, y: 24, width: 152, height: 202 } },
  { id: 'dot', clip: { x: 622, y: 268, width: 44, height: 158 } },
  { id: 'n', clip: { x: 666, y: 268, width: 100, height: 158 } },
  { id: 'e', clip: { x: 766, y: 268, width: 100, height: 158 } },
  { id: 't', clip: { x: 866, y: 268, width: 100, height: 158 } },
] as const;

export type LetterId = (typeof LETTERS)[number]['id'];

export const LETTER_ORDER: LetterId[] = ['H', 'A', 'U', 'N', 'G', 'O', 'dot', 'n', 'e', 't'];

/** Assembly origins for a soft elastic settle (viewBox units). */
export const ASSEMBLY_START: Record<LetterId, { x: number; y: number; rotation: number }> = {
  H: { x: -140, y: -90, rotation: -11 },
  A: { x: -90, y: 70, rotation: 8 },
  U: { x: -40, y: -110, rotation: -6 },
  N: { x: 30, y: 85, rotation: 7 },
  G: { x: 80, y: -75, rotation: -9 },
  O: { x: 130, y: 95, rotation: 10 },
  dot: { x: 120, y: 110, rotation: 5 },
  n: { x: 140, y: 125, rotation: 5 },
  e: { x: 150, y: 132, rotation: 6 },
  t: { x: 160, y: 140, rotation: 6 },
};

/** Scatter poses in CSS pixels (same scale as the live 208px lockup). */
const PIXEL_SCALE = 0.34;

export const PIXEL_ASSEMBLY_START: Record<LetterId, { x: number; y: number; rotation: number }> =
  Object.fromEntries(
    LETTER_ORDER.map((id) => {
      const start = ASSEMBLY_START[id];
      return [id, { x: start.x * PIXEL_SCALE, y: start.y * PIXEL_SCALE, rotation: start.rotation }];
    }),
  ) as Record<LetterId, { x: number; y: number; rotation: number }>;

export const SVG_ASSEMBLY_MOTION = {
  order: LETTER_ORDER,
  assemblyStart: PIXEL_ASSEMBLY_START,
} as const;

export function neighborPull(
  dragged: LetterId,
  offset: { x: number; y: number },
  letter: LetterId,
): { x: number; y: number } {
  const i = LETTER_ORDER.indexOf(dragged);
  const j = LETTER_ORDER.indexOf(letter);
  const distance = Math.abs(i - j);
  if (distance === 0) return offset;
  const falloff = distance === 1 ? 0.45 : distance === 2 ? 0.22 : 0.1;
  return { x: offset.x * falloff, y: offset.y * falloff };
}
