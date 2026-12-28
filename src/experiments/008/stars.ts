import { DISC, ORBIT_SHAPE } from './geometry';

export type StarKind = 'dot' | 'spark';

export interface Star {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly kind: StarKind;
}

type Seed = readonly [x: number, y: number, r: number];

function field(prefix: string, dots: readonly Seed[], sparks: readonly Seed[]): Star[] {
  return [
    ...dots.map(([x, y, r], index) => ({
      id: `${prefix}d${index}`,
      x,
      y,
      r,
      kind: 'dot' as const,
    })),
    ...sparks.map(([x, y, r], index) => ({
      id: `${prefix}s${index}`,
      x,
      y,
      r,
      kind: 'spark' as const,
    })),
  ];
}

/** Stars inside the disc, gathered in loose clusters above and below the name. */
export const DISC_STARS: readonly Star[] = field(
  'in',
  [
    [398, 128, 3],
    [380, 160, 3.4],
    [414, 166, 3.2],
    [388, 186, 2.6],
    [340, 184, 3],
    [348, 192, 2.8],
    [356, 198, 2.6],
    [344, 206, 2.8],
    [414, 200, 2.8],
    [458, 226, 3.4],
    [286, 244, 2.8],
    [296, 258, 2.6],
    [290, 474, 2.6],
    [270, 505, 3.2],
    [178, 548, 3],
    [210, 545, 3.4],
    [206, 562, 2.6],
    [218, 572, 3.2],
    [240, 535, 2.8],
    [310, 572, 3.2],
    [280, 594, 2.6],
    [314, 600, 2.6],
    [382, 594, 2.8],
    [440, 572, 2.8],
    [470, 610, 2.8],
    [492, 622, 3],
    [480, 640, 3.2],
    [540, 548, 2.8],
    [560, 600, 2.8],
    [572, 612, 3.2],
    [640, 545, 3.2],
    [628, 552, 2.6],
    [594, 552, 2.8],
    [616, 566, 2.8],
    [540, 620, 3],
    [520, 150, 2.6],
    [560, 190, 2.8],
    [225, 270, 2.6],
  ],
  [
    [458, 158, 13],
    [318, 250, 12],
    [420, 640, 13],
    [600, 566, 11],
    [288, 628, 12],
    [196, 270, 9],
  ],
);

/** Stars in the night around the insignia, in a 1600 × 1000 sky. */
export const SKY = { width: 1600, height: 1000 } as const;

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export const SKY_STARS: readonly Star[] = (() => {
  const random = seeded(1969);
  const stars: Star[] = [];
  for (let i = 0; stars.length < 64; i += 1) {
    const x = random() * SKY.width;
    const y = random() * SKY.height;
    const spark = i % 7 === 0;
    const r = spark ? 7 + random() * 6 : 1.2 + random() * 1.8;
    stars.push({ id: `sky${i}`, x, y, r, kind: spark ? 'spark' : 'dot' });
  }
  return stars;
})();

export function insideDisc(star: Star): boolean {
  return Math.hypot(star.x - DISC.cx, star.y - DISC.cy) + star.r < DISC.r;
}

/** True when a disc star sits on the orbit and belongs in front of the ring. */
export function nearOrbit(star: Star): boolean {
  const dx = star.x - ORBIT_SHAPE.cx;
  const dy = star.y - ORBIT_SHAPE.cy;
  const cos = Math.cos(ORBIT_SHAPE.tilt);
  const sin = Math.sin(ORBIT_SHAPE.tilt);
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  const n = Math.hypot(lx / ORBIT_SHAPE.long, ly / ORBIT_SHAPE.short);
  return Math.abs(n - 1) <= (star.r + 12) / ORBIT_SHAPE.short;
}

export const BACK_DISC_STARS: readonly Star[] = DISC_STARS.filter((star) => !nearOrbit(star));
export const FRONT_DISC_STARS: readonly Star[] = DISC_STARS.filter((star) => nearOrbit(star));

/** A four-point glint with concave sides. */
export function sparkPath(r: number): string {
  const c = r * 0.14;
  const n = (v: number) => v.toFixed(2);
  return `M0 ${n(-r)}Q${n(c)} ${n(-c)} ${n(r)} 0Q${n(c)} ${n(c)} 0 ${n(r)}Q${n(-c)} ${n(c)} ${n(-r)} 0Q${n(-c)} ${n(-c)} 0 ${n(-r)}Z`;
}

export function starsNear(stars: readonly Star[], x: number, y: number, radius: number): Star[] {
  return stars.filter((star) => Math.hypot(star.x - x, star.y - y) <= radius + star.r);
}
