export interface Point {
  readonly x: number;
  readonly y: number;
}

export const DISC = { cx: 400, cy: 400, r: 300 } as const;
export const VIEWBOX = { x: 0, y: 0, width: 800, height: 800 } as const;

export function cubic(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return {
    x: w0 * a.x + w1 * b.x + w2 * c.x + w3 * d.x,
    y: w0 * a.y + w1 * b.y + w2 * c.y + w3 * d.y,
  };
}

export function sample(a: Point, b: Point, c: Point, d: Point, steps: number): Point[] {
  return Array.from({ length: steps + 1 }, (_, index) => cubic(a, b, c, d, index / steps));
}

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

/** An open, tapered orbit: a rounded head at the lower left and a hairline tail below. */
export function orbitPath(): string {
  const center = { x: 408, y: 394 };
  const long = 232;
  const short = 98;
  const tilt = (50 * Math.PI) / 180;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const start = (64 * Math.PI) / 180;
  const sweep = (326 * Math.PI) / 180;
  const steps = 120;
  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = start + (sweep * i) / steps;
    const lx = Math.cos(a) * long;
    const ly = Math.sin(a) * short;
    points.push({ x: center.x + lx * cos - ly * sin, y: center.y + lx * sin + ly * cos });
  }
  const width = (t: number) => {
    if (t < 0.14) return 18 - 10.5 * smooth(t / 0.14);
    if (t > 0.8) return 7.5 - 7 * smooth((t - 0.8) / 0.2);
    return 7.5;
  };
  const { left, right } = edges(points, width);
  const head = points[0];
  const after = points[1];
  if (!head || !after) throw new Error('Orbit is empty');
  const dx = head.x - after.x;
  const dy = head.y - after.y;
  const length = Math.hypot(dx, dy) || 1;
  const dir = { x: dx / length, y: dy / length };
  const normal = normalAt(points, 0);
  const radius = width(0) / 2;
  const cap: Point[] = [];
  for (let i = 1; i < 12; i += 1) {
    const a = (Math.PI * i) / 12;
    const along = Math.sin(a) * radius * 1.15;
    const across = -Math.cos(a) * radius;
    cap.push(offset(offset(head, dir, along), normal, across));
  }
  return outline([...left, ...[...right].reverse(), ...cap]);
}
