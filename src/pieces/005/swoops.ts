/**
 * Calligraphic swoops for 005 Rocking Red.
 *
 * Each swoop is one closed, filled shape: a smooth centerline with a pressure profile that tapers
 * to a point at both ends. Authored in 1280×720 stage units over the chair's scrolls.
 */
import {
  ACT_TIMING,
  clamp01,
  easeInOutCubic,
  ROCKING_PALETTE,
  type RockingSample,
  staggeredPeel,
} from './rockingPhysics';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/** Smooth cubic path. Each later segment mirrors the previous handle, so joins never kink. */
interface Centerline {
  readonly start: readonly [x: number, y: number];
  readonly handle: readonly [x: number, y: number];
  readonly segments: readonly (readonly [hx: number, hy: number, x: number, y: number])[];
}

interface SwoopSpec {
  readonly line: Centerline;
  readonly color: string;
  /** Widest point of the stroke, in stage units. */
  readonly width: number;
  /** Where along the stroke the pen presses hardest [0, 1]. */
  readonly belly: number;
  /** How far the swoop trails the chair's rock. */
  readonly lag: number;
  /** Where it heads as it leaves for the wordmark. */
  readonly target: Point2D;
}

export interface Swoop extends Omit<SwoopSpec, 'line'> {
  /** Centerline resampled at even arc-length steps. */
  readonly points: readonly Point2D[];
  readonly center: Point2D;
  /** The fully drawn outline, built once. */
  readonly whole: Path2D;
}

const STAGE_W = 1280;
const STAGE_H = 720;
const PIVOT_X = 640;
const PIVOT_Y = 632;

const CENTERLINE_STEPS = 120;
const OUTLINE_STEPS = 56;

const DRAW_SECONDS = 1.7;
const DRAW_STAGGER = 0.26;

const SPECS: readonly SwoopSpec[] = [
  // The near side of the chair in one gesture: left scroll, up the diagonal, over the right arch
  {
    line: {
      start: [505, 118],
      handle: [370, 190],
      segments: [
        [112, 280, 124, 430],
        [350, 640, 480, 490],
        [790, 170, 1000, 180],
        [1260, 330, 1190, 440],
      ],
    },
    color: ROCKING_PALETTE.creamHighlight,
    width: 21,
    belly: 0.42,
    lag: 0,
    target: { x: 560, y: 257 },
  },
  // Right volute, curling inward
  {
    line: {
      start: [915, 676],
      handle: [800, 600],
      segments: [
        [790, 372, 960, 338],
        [1190, 500, 1070, 556],
        [936, 462, 1024, 452],
      ],
    },
    color: ROCKING_PALETTE.crimsonVivid,
    width: 19,
    belly: 0.4,
    lag: 0.1,
    target: { x: 960, y: 257 },
  },
  // Far-side scroll: hooked start into a rising wave
  {
    line: {
      start: [398, 262],
      handle: [390, 196],
      segments: [
        [288, 208, 288, 292],
        [400, 420, 505, 350],
        [650, 214, 770, 226],
      ],
    },
    color: ROCKING_PALETTE.crimsonVivid,
    width: 15,
    belly: 0.55,
    lag: 0.2,
    target: { x: 350, y: 257 },
  },
  // Long shallow wave under the seat rail
  {
    line: {
      start: [548, 186],
      handle: [620, 84],
      segments: [
        [750, 118, 850, 160],
        [1050, 176, 1140, 84],
      ],
    },
    color: ROCKING_PALETTE.honeyWood,
    width: 13,
    belly: 0.52,
    lag: 0.3,
    target: { x: 700, y: 257 },
  },
  // Open figure eight through the center
  {
    line: {
      start: [872, 404],
      handle: [880, 318],
      segments: [
        [790, 320, 700, 380],
        [500, 456, 500, 386],
        [600, 330, 700, 386],
        [906, 440, 946, 368],
      ],
    },
    color: ROCKING_PALETTE.honeyWood,
    width: 13,
    belly: 0.4,
    lag: 0.16,
    target: { x: 800, y: 435 },
  },
  // Lower left: a wave that ends in a curl
  {
    line: {
      start: [166, 470],
      handle: [226, 566],
      segments: [
        [330, 548, 400, 478],
        [566, 416, 546, 492],
        [448, 548, 464, 492],
      ],
    },
    color: ROCKING_PALETTE.crimsonVivid,
    width: 14,
    belly: 0.45,
    lag: 0.24,
    target: { x: 450, y: 257 },
  },
  // Along the table: a small loop, then the runner's long sweep
  {
    line: {
      start: [292, 660],
      handle: [356, 626],
      segments: [
        [346, 562, 300, 572],
        [270, 650, 356, 646],
        [620, 566, 770, 614],
        [960, 640, 1010, 600],
      ],
    },
    color: ROCKING_PALETTE.creamHighlight,
    width: 13,
    belly: 0.62,
    lag: 0.08,
    target: { x: 880, y: 435 },
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function pointAt(points: readonly Point2D[], u: number): Point2D {
  const f = clamp01(u) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f));
  const a = points[i];
  const b = points[i + 1];
  if (!a || !b) return { x: 0, y: 0 };
  return { x: lerp(a.x, b.x, f - i), y: lerp(a.y, b.y, f - i) };
}

/** Flattens a centerline to points at even arc-length steps, so pressure and pen speed stay even. */
export function sampleCenterline(line: Centerline, steps = CENTERLINE_STEPS): Point2D[] {
  const dense: Point2D[] = [{ x: line.start[0], y: line.start[1] }];
  const distance = [0];
  let [x0, y0] = line.start;
  let [x1, y1] = line.handle;
  let total = 0;

  for (const [x2, y2, x3, y3] of line.segments) {
    let px = x0;
    let py = y0;
    for (let i = 1; i <= 64; i += 1) {
      const t = i / 64;
      const k = 1 - t;
      const x = k ** 3 * x0 + 3 * k * k * t * x1 + 3 * k * t * t * x2 + t ** 3 * x3;
      const y = k ** 3 * y0 + 3 * k * k * t * y1 + 3 * k * t * t * y2 + t ** 3 * y3;
      total += Math.hypot(x - px, y - py);
      dense.push({ x, y });
      distance.push(total);
      px = x;
      py = y;
    }
    x1 = 2 * x3 - x2;
    y1 = 2 * y3 - y2;
    x0 = x3;
    y0 = y3;
  }

  const even: Point2D[] = [];
  let j = 0;
  for (let i = 0; i <= steps; i += 1) {
    const want = (total * i) / steps;
    while (j < dense.length - 2 && (distance[j + 1] ?? total) < want) j += 1;
    const from = distance[j] ?? 0;
    const span = (distance[j + 1] ?? total) - from;
    even.push(pointAt(dense, (j + (span > 0 ? (want - from) / span : 0)) / (dense.length - 1)));
  }
  return even;
}

/** Pen pressure along the stroke: zero at both ends, full at `belly`. */
export function pressure(u: number, belly: number): number {
  const skewed = clamp01(u) ** (Math.log(0.5) / Math.log(belly));
  return Math.max(0, Math.sin(Math.PI * skewed)) ** 1.15;
}

/**
 * Closed outline for the part of the stroke between `tail` and `head`: down one side and back up
 * the other. The taper follows the visible part, so a half-drawn swoop still ends in a point.
 */
export function swoopOutline(
  points: readonly Point2D[],
  width: number,
  belly: number,
  tail = 0,
  head = 1,
): Point2D[] {
  const span = head - tail;
  if (span <= 0.004) return [];
  const half = width * 0.5 * Math.min(1, span * 1.6) ** 0.6;
  const near: Point2D[] = [];
  const far: Point2D[] = [];
  for (let i = 0; i <= OUTLINE_STEPS; i += 1) {
    const u = i / OUTLINE_STEPS;
    const at = tail + span * u;
    const p = pointAt(points, at);
    const before = pointAt(points, at - 0.008);
    const after = pointAt(points, at + 0.008);
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const reach = (half * pressure(u, belly)) / (Math.hypot(dx, dy) || 1);
    near.push({ x: p.x - dy * reach, y: p.y + dx * reach });
    far.push({ x: p.x + dy * reach, y: p.y - dx * reach });
  }
  return near.concat(far.reverse());
}

function outlinePath(outline: readonly Point2D[]): Path2D {
  const path = new Path2D();
  outline.forEach((p, i) => {
    const next = outline[(i + 1) % outline.length] ?? p;
    const mx = (p.x + next.x) / 2;
    const my = (p.y + next.y) / 2;
    if (i === 0) path.moveTo(mx, my);
    else path.quadraticCurveTo(p.x, p.y, mx, my);
  });
  path.closePath();
  return path;
}

export function createSwoops(): Swoop[] {
  return SPECS.map(({ line, ...rest }) => {
    const points = sampleCenterline(line);
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return {
      ...rest,
      points,
      center: {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        y: (Math.min(...ys) + Math.max(...ys)) / 2,
      },
      whole: outlinePath(swoopOutline(points, rest.width, rest.belly)),
    };
  });
}

/**
 * Draws the swoops for this moment and reports whether anything was visible. Fully drawn swoops
 * reuse one path; the outline is rebuilt only while a swoop is being written or lifted away.
 */
export function renderSwoops(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  swoops: readonly Swoop[],
  sample: RockingSample,
): boolean {
  // Same fit as the footage: cover the stage, centered.
  const fit = Math.max(width / STAGE_W, height / STAGE_H);
  let visible = false;

  swoops.forEach((swoop, i) => {
    const start = ACT_TIMING.swirlStart + i * DRAW_STAGGER;
    const head = easeInOutCubic((sample.time - start) / DRAW_SECONDS);
    const leave = staggeredPeel(sample.resolveProgress, i, swoops.length, 0.45);
    if (head - leave <= 0.004) return;
    visible = true;

    const angle =
      sample.angleRad * (1 + swoop.lag * 0.45) - sample.angularVelocity * swoop.lag * 0.18;
    const glide = leave * 0.4;
    const shrink = 1 - leave * 0.3;

    ctx.save();
    ctx.translate((width - STAGE_W * fit) / 2, (height - STAGE_H * fit) / 2);
    ctx.scale(fit, fit);
    ctx.translate(
      (swoop.target.x - swoop.center.x) * glide,
      (swoop.target.y - swoop.center.y) * glide,
    );
    ctx.translate(PIVOT_X + sample.rollShift * 26, PIVOT_Y);
    ctx.rotate(angle);
    ctx.translate(swoop.center.x - PIVOT_X, swoop.center.y - PIVOT_Y);
    ctx.scale(shrink, shrink);
    ctx.translate(-swoop.center.x, -swoop.center.y);
    ctx.fillStyle = swoop.color;
    ctx.fill(
      head >= 1 && leave <= 0
        ? swoop.whole
        : outlinePath(swoopOutline(swoop.points, swoop.width, swoop.belly, leave, head)),
    );
    ctx.restore();
  });

  return visible;
}
