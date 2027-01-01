import type { Point } from './geometry';

type XY = readonly [x: number, y: number];
type Curve = readonly [c1: XY, c2: XY, to: XY];

interface Edge {
  readonly from: XY;
  readonly curves: readonly Curve[];
}

const TIP: XY = [790.9, 127.8];
const NOTCH: XY = [645.5, 287.1];

/** Bigger tongue, stretched a little farther along its swoop. */
export const TONGUE_SCALE = 1.08;
export const TONGUE_LENGTH = 1.1;
const TONGUE_ORIGIN = { x: 400, y: 400 };
const TONGUE_AXIS = Math.atan2(TIP[1] - 560, TIP[0] - 110);

function shape([x, y]: XY): XY {
  const dx = x - TONGUE_ORIGIN.x;
  const dy = y - TONGUE_ORIGIN.y;
  const cos = Math.cos(TONGUE_AXIS);
  const sin = Math.sin(TONGUE_AXIS);
  const along = dx * cos + dy * sin;
  const across = -dx * sin + dy * cos;
  const stretched = along * TONGUE_SCALE * TONGUE_LENGTH;
  const widened = across * TONGUE_SCALE;
  return [
    TONGUE_ORIGIN.x + stretched * cos - widened * sin,
    TONGUE_ORIGIN.y + stretched * sin + widened * cos,
  ];
}

/** The four edges of the red vector, each running from its tail toward the tip. */
const EDGES = {
  upperOuter: {
    from: [64.6, 488],
    curves: [
      [
        [138, 444.9],
        [211.3, 415.8],
        [284.7, 392.1],
      ],
      [
        [358.1, 368.5],
        [431.4, 345.4],
        [504.8, 315.6],
      ],
      [
        [559, 293.5],
        [613.2, 270.5],
        [667.5, 235.4],
      ],
      [[708.6, 208.7], [749.8, 180.6], TIP],
    ],
  },
  lowerOuter: {
    from: [146.9, 669.4],
    curves: [
      [
        [192.8, 624.5],
        [238.8, 587.6],
        [284.7, 553.5],
      ],
      [
        [332.5, 518.1],
        [380.4, 485.4],
        [428.2, 455.1],
      ],
      [
        [476.1, 424.8],
        [523.9, 394.8],
        [571.8, 361.3],
      ],
      [
        [613.2, 332.2],
        [654.7, 302.9],
        [696.2, 262.9],
      ],
      [[727.8, 232.5], [759.3, 206.2], TIP],
    ],
  },
  lowerInner: {
    from: [146.9, 659.3],
    curves: [
      [
        [202.4, 609.1],
        [257.9, 556.4],
        [313.4, 518.1],
      ],
      [
        [370.8, 478.4],
        [428.2, 440],
        [485.6, 404.5],
      ],
      [[538.9, 371.5], [592.2, 336], NOTCH],
    ],
  },
  upperInner: {
    from: [72.2, 490.7],
    curves: [
      [
        [127.1, 458],
        [182, 443.8],
        [236.8, 429.2],
      ],
      [
        [307, 410.5],
        [377.2, 395.7],
        [447.4, 374.2],
      ],
      [[513.4, 354], [579.4, 329.9], NOTCH],
    ],
  },
} satisfies Record<string, Edge>;

const SHAPED_TIP = shape(TIP);
const SHAPED_NOTCH = shape(NOTCH);

export const VECTOR_TIP: Point = { x: SHAPED_TIP[0], y: SHAPED_TIP[1] };
export const VECTOR_NOTCH: Point = { x: SHAPED_NOTCH[0], y: SHAPED_NOTCH[1] };

/** Moves one control point of the vector. The same input must give the same output. */
export type Warp = (point: Point) => Point;

const still: Warp = (point) => point;

function at([x, y]: XY, warp: Warp): string {
  const [sx, sy] = shape([x, y]);
  const p = warp({ x: sx, y: sy });
  return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
}

function forward(edge: Edge, warp: Warp): string {
  return edge.curves
    .map(([c1, c2, to]) => `C${at(c1, warp)} ${at(c2, warp)} ${at(to, warp)}`)
    .join('');
}

function backward(edge: Edge, warp: Warp): string {
  return edge.curves
    .map(([c1, c2], index) => {
      const to = edge.curves[index - 1]?.[2] ?? edge.from;
      return `C${at(c2, warp)} ${at(c1, warp)} ${at(to, warp)}`;
    })
    .reverse()
    .join('');
}

/** The classic swept red vector as one closed path. Pass a warp to animate its shape. */
export function vectorPath(warp: Warp = still): string {
  const { upperOuter, lowerOuter, lowerInner, upperInner } = EDGES;
  return [
    `M${at(upperOuter.from, warp)}`,
    forward(upperOuter, warp),
    backward(lowerOuter, warp),
    `L${at(lowerInner.from, warp)}`,
    forward(lowerInner, warp),
    backward(upperInner, warp),
    'Z',
  ].join('');
}

/** The thin lower prong, from its tail to the notch and on to the shared tip. */
function lowerProng(warp: Warp): string {
  const { lowerOuter, lowerInner } = EDGES;
  return [
    `M${at(lowerInner.from, warp)}`,
    forward(lowerInner, warp),
    `L${at(TIP, warp)}`,
    backward(lowerOuter, warp),
    'Z',
  ].join('');
}

/**
 * The tongue split at its fork, so the words sit between the prongs. The back is the whole
 * tongue; the front redraws the lower prong. They join past the lettering, so no cut shows.
 */
export function vectorForks(warp: Warp = still): { back: string; front: string } {
  return { back: vectorPath(warp), front: lowerProng(warp) };
}
