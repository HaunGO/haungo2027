export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Where the blade tip is, given the grip, the sword's size and its rotation in degrees. */
export function bladeTip(
  grip: Point,
  width: number,
  height: number,
  rotation: number,
  originX = 0.15,
): Point {
  const radians = (rotation * Math.PI) / 180;
  const reach = width * (1 - originX);
  const drop = height * 0.02;
  return {
    x: grip.x + Math.cos(radians) * reach - Math.sin(radians) * drop,
    y: grip.y + Math.sin(radians) * reach + Math.cos(radians) * drop,
  };
}

/** True when the segment from `a` to `b` comes within `padding` of the box. */
export function segmentHitsBox(a: Point, b: Point, box: Box, padding: number): boolean {
  const grown = {
    left: box.left - padding,
    top: box.top - padding,
    right: box.right + padding,
    bottom: box.bottom + padding,
  };
  if (inside(a, grown) || inside(b, grown)) return true;
  const edges: [Point, Point][] = [
    [
      { x: grown.left, y: grown.top },
      { x: grown.right, y: grown.top },
    ],
    [
      { x: grown.right, y: grown.top },
      { x: grown.right, y: grown.bottom },
    ],
    [
      { x: grown.right, y: grown.bottom },
      { x: grown.left, y: grown.bottom },
    ],
    [
      { x: grown.left, y: grown.bottom },
      { x: grown.left, y: grown.top },
    ],
  ];
  return edges.some(([c, d]) => crosses(a, b, c, d));
}

function inside(point: Point, box: Box): boolean {
  return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
}

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const ab = side(a, b, c) * side(a, b, d);
  const cd = side(c, d, a) * side(c, d, b);
  return ab < 0 && cd < 0;
}
