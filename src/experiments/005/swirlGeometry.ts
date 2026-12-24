/**
 * Parametric mathematical curve generators for 005 Rocking Red.
 * All geometry is authored in a 1280×720 stage coordinate system aligned to the
 * bentwood rocking chair's real S-scroll, C-volute, and rolling runner arc.
 */

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export function pointsToSvgPath(points: readonly Point2D[]): string {
  if (points.length === 0) return '';
  let d = `M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i]!;
    d += ` L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Euler / Cornu clothoid spiral: curvature increases linearly with arc length.
 * Echoes the sweeping left-to-center bentwood 'S' scroll of the rocking chair.
 */
export function generateClothoidPoints(options: {
  cx: number;
  cy: number;
  scale: number;
  tMin: number;
  tMax: number;
  steps: number;
  rotationRad?: number;
  flipX?: boolean;
}): Point2D[] {
  const { cx, cy, scale, tMin, tMax, steps, rotationRad = 0, flipX = false } = options;
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const pts: Point2D[] = [];

  // Integrate Fresnel C(t) and S(t) via midpoint rule from 0 outward
  const evalFresnel = (tVal: number): { x: number; y: number } => {
    const n = 48;
    const h = tVal / n;
    let fx = 0;
    let fy = 0;
    for (let i = 0; i < n; i += 1) {
      const u = (i + 0.5) * h;
      const arg = (Math.PI * u * u) / 2;
      fx += Math.cos(arg) * h;
      fy += Math.sin(arg) * h;
    }
    return { x: fx, y: fy };
  };

  for (let i = 0; i <= steps; i += 1) {
    const t = tMin + ((tMax - tMin) * i) / steps;
    const f = evalFresnel(t);
    const lx = (flipX ? -f.x : f.x) * scale;
    const ly = f.y * scale;
    pts.push({
      x: cx + lx * cosR - ly * sinR,
      y: cy + lx * sinR + ly * cosR,
    });
  }
  return pts;
}

/**
 * Golden / logarithmic spiral r(θ) = a * exp(b * θ).
 * Echoes the chair's iconic right-side bentwood 'C' volute scroll.
 */
export function generateLogSpiralPoints(options: {
  cx: number;
  cy: number;
  a: number;
  b: number;
  thetaStart: number;
  thetaEnd: number;
  steps: number;
  direction?: 1 | -1;
}): Point2D[] {
  const { cx, cy, a, b, thetaStart, thetaEnd, steps, direction = 1 } = options;
  const pts: Point2D[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const theta = thetaStart + ((thetaEnd - thetaStart) * i) / steps;
    const r = a * Math.exp(b * (theta - thetaStart));
    const ang = direction * theta;
    pts.push({
      x: cx + r * Math.cos(ang),
      y: cy + r * Math.sin(ang),
    });
  }
  return pts;
}

/**
 * Epitrochoid / rolling-runner involute arc echoing the curved wooden rocker base
 * rolling across the slatted table.
 */
export function generateEpitrochoidPoints(options: {
  cx: number;
  cy: number;
  R: number;
  r: number;
  d: number;
  tStart: number;
  tEnd: number;
  steps: number;
  scaleY?: number;
}): Point2D[] {
  const { cx, cy, R, r, d, tStart, tEnd, steps, scaleY = 1 } = options;
  const pts: Point2D[] = [];
  const ratio = (R + r) / r;
  for (let i = 0; i <= steps; i += 1) {
    const t = tStart + ((tEnd - tStart) * i) / steps;
    const x = (R + r) * Math.cos(t) - d * Math.cos(ratio * t);
    const y = ((R + r) * Math.sin(t) - d * Math.sin(ratio * t)) * scaleY;
    pts.push({ x: cx + x, y: cy + y });
  }
  return pts;
}

export interface MathGeometrySpec {
  readonly mainClothoidD: string;
  readonly counterClothoidD: string;
  readonly rightVoluteD: string;
  readonly innerVoluteD: string;
  readonly runnerArcD: string;
  readonly orbitalArcD: string;
  readonly osculatingCircles: readonly { cx: number; cy: number; r: number }[];
  readonly pivot: Point2D;
}

/** Builds the complete set of mathematical drafting curves aligned to the red rocker. */
export function buildMathGeometry(): MathGeometrySpec {
  // Primary S-scroll sweeping from bottom-left rocker up through center to top-left volute
  const mainClothoid = generateClothoidPoints({
    cx: 485,
    cy: 390,
    scale: 355,
    tMin: -1.85,
    tMax: 1.85,
    steps: 96,
    rotationRad: -0.48,
  });

  // Far-side parallax counter-clothoid
  const counterClothoid = generateClothoidPoints({
    cx: 545,
    cy: 360,
    scale: 245,
    tMin: -1.65,
    tMax: 1.65,
    steps: 72,
    rotationRad: -0.35,
    flipX: true,
  });

  // Right-side iconic bentwood C-volute (golden spiral growth factor)
  const goldenB = Math.log(1.6180339887) / (Math.PI / 2);
  const rightVolute = generateLogSpiralPoints({
    cx: 955,
    cy: 430,
    a: 24,
    b: goldenB * 0.62,
    thetaStart: 0.4,
    thetaEnd: Math.PI * 3.85,
    steps: 110,
    direction: 1,
  });

  // Secondary nested C-volute (far-side wooden curl)
  const innerVolute = generateLogSpiralPoints({
    cx: 790,
    cy: 355,
    a: 18,
    b: goldenB * 0.56,
    thetaStart: 0.8,
    thetaEnd: Math.PI * 3.2,
    steps: 84,
    direction: -1,
  });

  // Rolling rocker runner arc along the slatted table
  const runnerArc = generateEpitrochoidPoints({
    cx: 640,
    cy: 48,
    R: 540,
    r: 108,
    d: 58,
    tStart: Math.PI * 0.31,
    tEnd: Math.PI * 0.69,
    steps: 72,
    scaleY: 0.92,
  });

  // Upper orbital harmonic arc framing the resolve zone
  const orbitalArc = generateEpitrochoidPoints({
    cx: 640,
    cy: 360,
    R: 265,
    r: 66,
    d: 44,
    tStart: -Math.PI * 0.9,
    tEnd: Math.PI * 0.9,
    steps: 100,
    scaleY: 0.62,
  });

  return {
    mainClothoidD: pointsToSvgPath(mainClothoid),
    counterClothoidD: pointsToSvgPath(counterClothoid),
    rightVoluteD: pointsToSvgPath(rightVolute),
    innerVoluteD: pointsToSvgPath(innerVolute),
    runnerArcD: pointsToSvgPath(runnerArc),
    orbitalArcD: pointsToSvgPath(orbitalArc),
    osculatingCircles: [
      { cx: 955, cy: 430, r: 132 },
      { cx: 955, cy: 430, r: 78 },
      { cx: 332, cy: 488, r: 112 },
      { cx: 790, cy: 355, r: 66 },
      { cx: 640, cy: 360, r: 185 },
    ],
    pivot: { x: 640, y: 632 },
  };
}
