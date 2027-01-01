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
