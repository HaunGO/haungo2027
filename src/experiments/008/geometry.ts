export interface Point {
  readonly x: number;
  readonly y: number;
}

export const DISC = { cx: 400, cy: 400, r: 300 } as const;
export const VIEWBOX = { x: 0, y: 0, width: 800, height: 800 } as const;

export function normalAt(points: readonly Point[], index: number): Point {
  const prev = points[Math.max(0, index - 1)];
  const next = points[Math.min(points.length - 1, index + 1)];
  if (!prev || !next) return { x: 0, y: 1 };
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: -dy / length, y: dx / length };
}

export function offset(point: Point, normal: Point, amount: number): Point {
  return { x: point.x + normal.x * amount, y: point.y + normal.y * amount };
}

export function edges(
  points: readonly Point[],
  width: (t: number) => number,
): { left: Point[]; right: Point[] } {
  const left: Point[] = [];
  const right: Point[] = [];
  points.forEach((point, index) => {
    const half = width(index / (points.length - 1)) / 2;
    const normal = normalAt(points, index);
    left.push(offset(point, normal, half));
    right.push(offset(point, normal, -half));
  });
  return { left, right };
}

export function outline(points: readonly Point[]): string {
  return `M ${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')} Z`;
}

export function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

export const ORBIT_SHAPE = {
  cx: 408,
  cy: 394,
  long: 232,
  short: 98,
  tilt: (50 * Math.PI) / 180,
} as const;

const ORBIT_STEPS = 120;
const ORBIT_LEFT = 33;

function orbitCenterline(): Point[] {
  const center = { x: ORBIT_SHAPE.cx, y: ORBIT_SHAPE.cy };
  const cos = Math.cos(ORBIT_SHAPE.tilt);
  const sin = Math.sin(ORBIT_SHAPE.tilt);
  const start = (64 * Math.PI) / 180;
  const sweep = (326 * Math.PI) / 180;
  const points: Point[] = [];
  for (let i = 0; i <= ORBIT_STEPS; i += 1) {
    const a = start + (sweep * i) / ORBIT_STEPS;
    const lx = Math.cos(a) * ORBIT_SHAPE.long;
    const ly = Math.sin(a) * ORBIT_SHAPE.short;
    points.push({ x: center.x + lx * cos - ly * sin, y: center.y + lx * sin + ly * cos });
  }
  return points;
}

function orbitWidth(t: number): number {
  if (t < 0.14) return 18 - 10.5 * smooth(t / 0.14);
  if (t > 0.8) return 7.5 - 7 * smooth((t - 0.8) / 0.2);
  return 7.5;
}

function orbitHead(points: readonly Point[]): Point[] {
  const head = points[0];
  const after = points[1];
  if (!head || !after) throw new Error('Orbit is empty');
  const dx = head.x - after.x;
  const dy = head.y - after.y;
  const length = Math.hypot(dx, dy) || 1;
  const dir = { x: dx / length, y: dy / length };
  const normal = normalAt(points, 0);
  const radius = orbitWidth(0) / 2;
  const cap: Point[] = [];
  for (let i = 1; i < 12; i += 1) {
    const a = (Math.PI * i) / 12;
    const along = Math.sin(a) * radius * 1.15;
    const across = -Math.cos(a) * radius;
    cap.push(offset(offset(head, dir, along), normal, across));
  }
  return cap;
}

function orbitRibbon(points: readonly Point[], from: number, to: number, capHead: boolean): string {
  const slice = points.slice(from, to + 1);
  const { left, right } = edges(slice, (t) => {
    const index = from + t * (to - from);
    return orbitWidth(index / ORBIT_STEPS);
  });
  const cap = capHead ? orbitHead(points) : [];
  return outline([...left, ...[...right].reverse(), ...cap]);
}

/** An open, tapered orbit: a rounded head at the lower left and a hairline tail below. */
export function orbitPath(): string {
  const points = orbitCenterline();
  return orbitRibbon(points, 0, ORBIT_STEPS, true);
}

/** The ring split into back and front. The joint covers the front ring's shadow where they meet. */
export function orbitArcs(): { lead: string; rest: string; joint: string } {
  const points = orbitCenterline();
  return {
    lead: orbitRibbon(points, 0, ORBIT_LEFT, true),
    rest: orbitRibbon(points, ORBIT_LEFT, ORBIT_STEPS, false),
    joint: orbitRibbon(points, ORBIT_LEFT - 3, ORBIT_LEFT + 3, false),
  };
}
