import {
  clamp01,
  ROCKING_PALETTE,
  type RockingSample,
  staggeredPeel,
} from './rockingPhysics';
import {
  generateClothoidPoints,
  generateEpitrochoidPoints,
  generateLogSpiralPoints,
  type Point2D,
} from './swirlGeometry';

interface BrushRibbon {
  readonly id: number;
  readonly basePoints: readonly Point2D[];
  readonly color: string;
  readonly highlightColor: string;
  readonly width: number;
  readonly bristles: number;
  readonly phaseLag: number;
  readonly speedBias: number;
  readonly targetLetterIndex: number;
  readonly seed: number;
}

export interface LiveStroke {
  points: { x: number; y: number; vx: number; vy: number }[];
  color: string;
  width: number;
  life: number;
  maxLife: number;
  seed: number;
}

/** Normalized target anchors for the 10 HAUNGO.net letters inside the 1280×720 stage. */
const LETTER_ANCHORS: readonly Point2D[] = [
  { x: 356, y: 318 }, // H
  { x: 446, y: 318 }, // A
  { x: 536, y: 318 }, // U
  { x: 632, y: 318 }, // N
  { x: 726, y: 318 }, // G
  { x: 822, y: 318 }, // O
  { x: 684, y: 416 }, // .
  { x: 742, y: 416 }, // n
  { x: 814, y: 416 }, // e
  { x: 882, y: 416 }, // t
];

const STAGE_W = 1280;
const STAGE_H = 720;
const PIVOT_X = 640;
const PIVOT_Y = 632;

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Builds 14 multi-filament calligraphic brush ribbons aligned to the chair's scrolls. */
export function createBrushRibbons(): BrushRibbon[] {
  const goldenB = Math.log(1.6180339887) / (Math.PI / 2);
  const ribbons: BrushRibbon[] = [];

  const specs: {
    points: Point2D[];
    color: string;
    highlightColor: string;
    width: number;
    bristles: number;
    phaseLag: number;
    speedBias: number;
    letter: number;
  }[] = [
    // Primary S-scroll crimson strokes
    {
      points: generateClothoidPoints({
        cx: 485,
        cy: 392,
        scale: 360,
        tMin: -1.85,
        tMax: 1.85,
        steps: 56,
        rotationRad: -0.48,
      }),
      color: ROCKING_PALETTE.crimsonVivid,
      highlightColor: ROCKING_PALETTE.honeyWood,
      width: 11.5,
      bristles: 8,
      phaseLag: 0.0,
      speedBias: 1.0,
      letter: 0,
    },
    {
      points: generateClothoidPoints({
        cx: 498,
        cy: 404,
        scale: 332,
        tMin: -1.75,
        tMax: 1.65,
        steps: 52,
        rotationRad: -0.44,
      }),
      color: ROCKING_PALETTE.honeyWood,
      highlightColor: ROCKING_PALETTE.creamHighlight,
      width: 7.5,
      bristles: 6,
      phaseLag: 0.14,
      speedBias: 1.15,
      letter: 1,
    },
    {
      points: generateClothoidPoints({
        cx: 468,
        cy: 376,
        scale: 382,
        tMin: -1.65,
        tMax: 1.75,
        steps: 52,
        rotationRad: -0.52,
      }),
      color: ROCKING_PALETTE.oxblood,
      highlightColor: ROCKING_PALETTE.crimsonMid,
      width: 13.0,
      bristles: 7,
      phaseLag: 0.24,
      speedBias: 0.9,
      letter: 2,
    },
    // Counter S-scroll (far-side bentwood echo)
    {
      points: generateClothoidPoints({
        cx: 560,
        cy: 356,
        scale: 255,
        tMin: -1.6,
        tMax: 1.6,
        steps: 48,
        rotationRad: -0.32,
        flipX: true,
      }),
      color: ROCKING_PALETTE.crimsonMid,
      highlightColor: ROCKING_PALETTE.creamHighlight,
      width: 8.5,
      bristles: 6,
      phaseLag: 0.18,
      speedBias: 1.05,
      letter: 3,
    },
    // Right-side iconic C-volute spirals
    {
      points: generateLogSpiralPoints({
        cx: 955,
        cy: 430,
        a: 24,
        b: goldenB * 0.62,
        thetaStart: 0.4,
        thetaEnd: Math.PI * 3.8,
        steps: 64,
        direction: 1,
      }),
      color: ROCKING_PALETTE.crimsonVivid,
      highlightColor: ROCKING_PALETTE.honeyWood,
      width: 12.0,
      bristles: 8,
      phaseLag: 0.06,
      speedBias: 1.1,
      letter: 5,
    },
    {
      points: generateLogSpiralPoints({
        cx: 948,
        cy: 426,
        a: 28,
        b: goldenB * 0.6,
        thetaStart: 0.6,
        thetaEnd: Math.PI * 3.55,
        steps: 56,
        direction: 1,
      }),
      color: ROCKING_PALETTE.creamHighlight,
      highlightColor: ROCKING_PALETTE.honeyWood,
      width: 6.2,
      bristles: 5,
      phaseLag: 0.22,
      speedBias: 1.25,
      letter: 4,
    },
    {
      points: generateLogSpiralPoints({
        cx: 966,
        cy: 438,
        a: 20,
        b: goldenB * 0.64,
        thetaStart: 0.2,
        thetaEnd: Math.PI * 3.7,
        steps: 56,
        direction: 1,
      }),
      color: ROCKING_PALETTE.oxblood,
      highlightColor: ROCKING_PALETTE.crimsonVivid,
      width: 10.5,
      bristles: 7,
      phaseLag: 0.3,
      speedBias: 0.85,
      letter: 9,
    },
    // Inner nested C-volute
    {
      points: generateLogSpiralPoints({
        cx: 790,
        cy: 355,
        a: 18,
        b: goldenB * 0.56,
        thetaStart: 0.8,
        thetaEnd: Math.PI * 3.2,
        steps: 52,
        direction: -1,
      }),
      color: ROCKING_PALETTE.honeyWood,
      highlightColor: ROCKING_PALETTE.creamHighlight,
      width: 7.5,
      bristles: 6,
      phaseLag: 0.16,
      speedBias: 1.0,
      letter: 6,
    },
    // Lower left counter-volute
    {
      points: generateLogSpiralPoints({
        cx: 332,
        cy: 488,
        a: 22,
        b: goldenB * 0.58,
        thetaStart: 0.5,
        thetaEnd: Math.PI * 3.35,
        steps: 54,
        direction: -1,
      }),
      color: ROCKING_PALETTE.crimsonVivid,
      highlightColor: ROCKING_PALETTE.creamHighlight,
      width: 9.5,
      bristles: 7,
      phaseLag: 0.12,
      speedBias: 0.95,
      letter: 0,
    },
    // Rolling rocker runner dry-brush sweeps
    {
      points: generateEpitrochoidPoints({
        cx: 640,
        cy: 56,
        R: 540,
        r: 108,
        d: 58,
        tStart: Math.PI * 0.31,
        tEnd: Math.PI * 0.69,
        steps: 52,
        scaleY: 0.92,
      }),
      color: ROCKING_PALETTE.honeyWood,
      highlightColor: ROCKING_PALETTE.creamHighlight,
      width: 10.0,
      bristles: 7,
      phaseLag: 0.08,
      speedBias: 1.0,
      letter: 7,
    },
    {
      points: generateEpitrochoidPoints({
        cx: 640,
        cy: 68,
        R: 548,
        r: 108,
        d: 54,
        tStart: Math.PI * 0.33,
        tEnd: Math.PI * 0.67,
        steps: 48,
        scaleY: 0.92,
      }),
      color: ROCKING_PALETTE.crimsonMid,
      highlightColor: ROCKING_PALETTE.oxblood,
      width: 8.0,
      bristles: 6,
      phaseLag: 0.2,
      speedBias: 0.9,
      letter: 8,
    },
    // High atmospheric calligraphic flourishes bridging left & right volutes
    {
      points: generateEpitrochoidPoints({
        cx: 640,
        cy: 350,
        R: 265,
        r: 66,
        d: 44,
        tStart: -Math.PI * 0.85,
        tEnd: Math.PI * 0.78,
        steps: 58,
        scaleY: 0.6,
      }),
      color: ROCKING_PALETTE.creamHighlight,
      highlightColor: ROCKING_PALETTE.honeyWood,
      width: 5.5,
      bristles: 5,
      phaseLag: 0.28,
      speedBias: 1.18,
      letter: 3,
    },
    {
      points: generateEpitrochoidPoints({
        cx: 640,
        cy: 368,
        R: 235,
        r: 58,
        d: 38,
        tStart: -Math.PI * 0.72,
        tEnd: Math.PI * 0.88,
        steps: 54,
        scaleY: 0.56,
      }),
      color: ROCKING_PALETTE.crimsonVivid,
      highlightColor: ROCKING_PALETTE.creamHighlight,
      width: 7.2,
      bristles: 6,
      phaseLag: 0.34,
      speedBias: 1.12,
      letter: 5,
    },
    {
      points: generateLogSpiralPoints({
        cx: 640,
        cy: 345,
        a: 32,
        b: goldenB * 0.5,
        thetaStart: 0.3,
        thetaEnd: Math.PI * 2.9,
        steps: 50,
        direction: 1,
      }),
      color: ROCKING_PALETTE.warmOchre,
      highlightColor: ROCKING_PALETTE.creamHighlight,
      width: 6.0,
      bristles: 5,
      phaseLag: 0.26,
      speedBias: 1.05,
      letter: 4,
    },
  ];

  specs.forEach((s, idx) => {
    ribbons.push({
      id: idx,
      basePoints: s.points,
      color: s.color,
      highlightColor: s.highlightColor,
      width: s.width,
      bristles: s.bristles,
      phaseLag: s.phaseLag,
      speedBias: s.speedBias,
      targetLetterIndex: s.letter,
      seed: idx * 17.31 + 3.7,
    });
  });

  return ribbons;
}

/** Transforms a 1280×720 stage point into viewport canvas pixels (cover-fit on desktop, safe-fit on portrait). */
export function stageToCanvas(
  x: number,
  y: number,
  canvasW: number,
  canvasH: number,
): { x: number; y: number; scale: number } {
  // Exact match to SVG preserveAspectRatio="xMidYMid slice" so brush strokes & math curves stay pixel-locked
  const scale = Math.max(canvasW / STAGE_W, canvasH / STAGE_H);
  const offsetX = (canvasW - STAGE_W * scale) * 0.5;
  const offsetY = (canvasH - STAGE_H * scale) * 0.5;
  return { x: offsetX + x * scale, y: offsetY + y * scale, scale };
}

/** Draws a single multi-filament dry-brush calligraphic ribbon along `pts`. */
function drawDryBrushCurve(
  ctx: CanvasRenderingContext2D,
  pts: readonly Point2D[],
  color: string,
  highlightColor: string,
  baseWidth: number,
  bristles: number,
  alpha: number,
  seed: number,
  drawHeadFraction: number,
): void {
  const count = pts.length;
  if (count < 3 || alpha <= 0.01 || drawHeadFraction <= 0.02) return;
  const maxIdx = Math.max(2, Math.floor((count - 1) * clamp01(drawHeadFraction)));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let b = 0; b < bristles; b += 1) {
    const bf = bristles > 1 ? b / (bristles - 1) - 0.5 : 0; // [-0.5, 0.5]
    const bristleOffset = bf * baseWidth * 1.15;
    const isHighlight = b === bristles - 1 || b === 0;
    const strokeStyle = isHighlight ? highlightColor : color;
    const bristleAlpha = alpha * (isHighlight ? 0.52 : 0.72 - Math.abs(bf) * 0.35);
    const bristleWidth = Math.max(0.85, baseWidth * (0.28 - Math.abs(bf) * 0.16));

    ctx.strokeStyle = strokeStyle;
    ctx.globalAlpha = clamp01(bristleAlpha);

    // Break into short tapered segments with organic dry-brush gaps on outer bristles
    let drawing = false;
    for (let i = 0; i < maxIdx; i += 1) {
      const u = i / Math.max(1, count - 1);
      const pressure = Math.sin(Math.PI * u) ** 0.78;
      // Deterministic dry-brush ink skip on outer filaments near tail/start
      const grain = hash01(seed + b * 31.7 + i * 2.13);
      const skipThreshold = Math.abs(bf) * 0.55 + (1 - pressure) * 0.38;
      if (grain < skipThreshold * 0.42) {
        if (drawing) {
          ctx.stroke();
          drawing = false;
        }
        continue;
      }

      const p0 = pts[i]!;
      const p1 = pts[Math.min(count - 1, i + 1)]!;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const wobble = Math.sin(u * 19 + seed + b * 1.9) * (baseWidth * 0.14);
      const off = bristleOffset * (0.65 + 0.5 * pressure) + wobble;
      const x = p0.x + nx * off;
      const y = p0.y + ny * off;

      if (!drawing) {
        ctx.beginPath();
        ctx.lineWidth = Math.max(0.7, bristleWidth * (0.45 + 0.85 * pressure));
        ctx.moveTo(x, y);
        drawing = true;
      } else {
        ctx.lineTo(x, y);
        if (i % 5 === 0) {
          ctx.stroke();
          ctx.beginPath();
          ctx.lineWidth = Math.max(0.7, bristleWidth * (0.45 + 0.85 * pressure));
          ctx.moveTo(x, y);
        }
      }
    }
    if (drawing) ctx.stroke();
  }

  ctx.restore();
}

export interface BrushRenderContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly ribbons: readonly BrushRibbon[];
  readonly sample: RockingSample;
  readonly interactiveAngle: number;
  readonly interactiveShiftX: number;
  readonly liveStrokes: readonly LiveStroke[];
}

/** Renders all choreographed dry-brush ribbons and interactive Act 4 strokes. */
export function renderBrushLayer({
  ctx,
  width,
  height,
  ribbons,
  sample,
  interactiveAngle,
  interactiveShiftX,
  liveStrokes,
}: BrushRenderContext): void {
  ctx.clearRect(0, 0, width, height);

  const totalAngle = sample.angleRad + interactiveAngle;
  const totalShiftX = sample.rollShift * 26 + interactiveShiftX * 0.45;
  const vel = sample.angularVelocity;

  if (sample.swirlWeight > 0.01) {
    const ribbonCount = ribbons.length;
    for (let rIdx = 0; rIdx < ribbonCount; rIdx += 1) {
      const ribbon = ribbons[rIdx]!;
      const peel = staggeredPeel(sample.resolveProgress, rIdx, ribbonCount, 0.52);

      // Draw-on sweep during early Act 2 (4.5s -> 7.2s), staggered across ribbons
      const entryDelay = (rIdx / ribbonCount) * 1.4;
      const drawProgress = clamp01((sample.time - 4.4 - entryDelay) / 1.85);
      if (drawProgress <= 0.01) continue;

      // Fade out excess bristles smoothly once the ribbon has delivered its stroke to the logo
      const postPeelFade = 1 - clamp01((peel - 0.72) / 0.28);
      const alpha = sample.swirlWeight * (0.86 * postPeelFade + 0.1 * (1 - sample.resolveProgress));
      if (alpha <= 0.015) continue;

      const anchor = LETTER_ANCHORS[ribbon.targetLetterIndex] ?? { x: 640, y: 360 };
      const lagAngle = totalAngle * (1 + ribbon.phaseLag * 0.45) - vel * ribbon.phaseLag * 0.18;
      const cosA = Math.cos(lagAngle);
      const sinA = Math.sin(lagAngle);

      const transformed: Point2D[] = [];
      const nPts = ribbon.basePoints.length;

      for (let i = 0; i < nPts; i += 1) {
        const bp = ribbon.basePoints[i]!;
        const u = i / Math.max(1, nPts - 1);

        // Rotate around rolling rocker pivot + add subtle momentum whip along the tail
        const rx = bp.x - PIVOT_X;
        const ry = bp.y - PIVOT_Y;
        const whip = Math.sin(u * Math.PI) * vel * 22 * ribbon.speedBias;
        const rockedX = PIVOT_X + rx * cosA - ry * sinA + totalShiftX + whip;
        const rockedY = PIVOT_Y + rx * sinA + ry * cosA;

        // During Act 3, curve gracefully out of the rocking arc into a compact swirl around the target letter
        const swirlRadius = (1 - peel) * 58 + 10;
        const swirlAng = u * Math.PI * 2.4 + ribbon.seed + peel * 2.2;
        const targetX = anchor.x + Math.cos(swirlAng) * swirlRadius;
        const targetY = anchor.y + Math.sin(swirlAng) * swirlRadius * 0.72;

        // Cubic Bezier-like mid-arc lift so strokes curve organically instead of linear straight lines
        const arcLift = Math.sin(peel * Math.PI) * (46 + (rIdx % 3) * 18);
        const mx = rockedX + (targetX - rockedX) * peel;
        const my = rockedY + (targetY - rockedY) * peel - arcLift;

        const mapped = stageToCanvas(mx, my, width, height);
        transformed.push({ x: mapped.x, y: mapped.y });
      }

      const scaleRef = stageToCanvas(640, 360, width, height).scale;
      drawDryBrushCurve(
        ctx,
        transformed,
        ribbon.color,
        ribbon.highlightColor,
        ribbon.width * scaleRef,
        ribbon.bristles,
        alpha,
        ribbon.seed,
        drawProgress,
      );
    }
  }

  // Interactive Act 4 pointer dry-brush swirls
  for (const stroke of liveStrokes) {
    const lifeFrac = clamp01(stroke.life / stroke.maxLife);
    const alpha = Math.sin(lifeFrac * Math.PI) * 0.85;
    if (alpha <= 0.01 || stroke.points.length < 3) continue;
    drawDryBrushCurve(
      ctx,
      stroke.points,
      stroke.color,
      ROCKING_PALETTE.creamHighlight,
      stroke.width,
      6,
      alpha,
      stroke.seed,
      1,
    );
  }
}
