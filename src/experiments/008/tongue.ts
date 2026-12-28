import { edges, normalAt, offset, outline, sample, smooth, type Point } from './geometry';

const ROOT = { x: 58, y: 520 };
const SPLIT = { x: 640, y: 236 };

function sway(points: readonly Point[], time: number, from: number, to: number, phase: number) {
  return points.map((point, index) => {
    const along = from + ((to - from) * index) / (points.length - 1);
    const reach = along * along;
    const wave = Math.sin(along * 5.2 - time * 0.9 + phase) * 9 * reach;
    return offset(point, normalAt(points, index), wave);
  });
}

/** One smooth snake tongue: a long sweep across the disc that forks at the tip. */
export function tonguePath(time: number): string {
  const bodyLine = sample(ROOT, { x: 250, y: 420 }, { x: 470, y: 350 }, SPLIT, 48);
  const body = sway(bodyLine, time, 0, 0.7, 0);
  const end = body[body.length - 1] ?? SPLIT;
  const side = normalAt(body, body.length - 1);
  const dir = { x: side.y, y: -side.x };

  const bodyWidth = (t: number) => 7 + 39 * smooth(t * 1.05);
  const { left, right } = edges(body, bodyWidth);
  const half = bodyWidth(1) / 2;

  const prong = (sign: 1 | -1, reach: number, spread: number, phase: number) => {
    const base = offset(end, side, sign * half * 0.5);
    const c1 = offset(base, dir, reach * 0.35);
    const c2 = offset(offset(base, dir, reach * 0.7), side, sign * spread * 0.55);
    const tip = offset(offset(base, dir, reach), side, sign * spread);
    const line = sample(base, c1, c2, tip, 24).map((point, index, all) => {
      const t = index / (all.length - 1);
      const flick = Math.sin(time * 1.3 + phase + t * 2) * 7 * t * t;
      return offset(point, side, flick);
    });
    // Each prong starts as half the body, so its outer edge continues the body's edge.
    return edges(line, (t) => half * (1 - t) ** 0.8 + 0.6 * t);
  };

  // side points down-right of the sweep, so +1 is the lower prong.
  const lower = prong(1, 150, 34, 0.4);
  const upper = prong(-1, 175, 40, 1.9);

  return outline([
    ...left,
    ...lower.left.slice(1),
    ...[...lower.right].reverse().slice(1, -1),
    end,
    ...upper.left.slice(1),
    ...[...upper.right].reverse().slice(1, -1),
    ...[...right].reverse(),
  ]);
}
