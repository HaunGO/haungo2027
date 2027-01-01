/**
 * Pointer pixelation for 003 Pixel.
 * The crisp Georgia wordmark breaks into big, fat, square pixels that spring up off the canvas
 * in layers, some of them gold. The letters are masked away in small squares, never a soft fade,
 * and the intro builds the mark from coarse blocks down to crisp ink with the same mask.
 */

/** Side of each square pixel, as a fraction of the wordmark's rendered width. */
export const PIXEL_CELL_RATIO = 1 / 46;

/** Smallest and largest square pixel, in CSS pixels. */
export const PIXEL_CELL_LIMITS = { min: 6, max: 20 } as const;

/** Radius of the lifted patch around the pointer, in square pixels. */
export const PIXEL_RADIUS_CELLS = 4.5;

/** Touch devices get a wider pixelated disc so it remains visible around a thumb. */
export const PIXEL_TOUCH_RADIUS_SCALE = 1.85;

/** CSS pixels around the middle of a touch that blocks are pushed clear of, so a thumb hides none. */
export const PIXEL_THUMB_CLEARANCE = 36;

/** Share of that radius, measured in from the rim, that fades from crisp to fully pixelated. */
export const PIXEL_FEATHER = 0.55;

/** Alpha coverage below which a cell counts as empty. */
export const PIXEL_COVERAGE_MIN = 0.08;

/** Bone ink, in the shades a block can take. */
export const PIXEL_INKS = ['#e9e5dd', '#fffaf0', '#cbc5b8'] as const;

/** Gold, from lit to deep. */
export const PIXEL_GOLDS = ['#e6ac42', '#ffd987', '#bd7d26'] as const;

/** Share of blocks that are gold. */
export const PIXEL_GOLD_SHARE = 0.3;

/** How far each layer of blocks rises off the canvas, lowest first. */
export const PIXEL_LAYERS = [0.5, 1, 1.7] as const;

/** Intro: blocks per side of the coarsest square, and its timing in seconds. */
export const INTRO_BLOCK = 4;
export const INTRO_SWEEP = 0.75;
export const INTRO_JITTER = 0.4;
const INTRO_STAGE = 0.15;
const INTRO_HOLD = 0.3;
const INTRO_LANDING = 0.9;
const INTRO_END = INTRO_SWEEP + INTRO_JITTER + INTRO_STAGE * 2 + INTRO_HOLD + INTRO_LANDING;

/** Click shockwave: reach in cells, speed in cells per second, and kick. */
const WAVE_REACH = 15;
const WAVE_SPEED = 34;
const WAVE_KICK = 15;

const MAX_LIFT = 2.2;
const SVG_NS = 'http://www.w3.org/2000/svg';
const MASK_ID = 'pixel-mask-003';

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** Side of one square pixel for a wordmark this wide, in CSS pixels. */
export function pixelCellSize(wordmarkWidthPx: number): number {
  const raw = wordmarkWidthPx * PIXEL_CELL_RATIO;
  return Math.max(PIXEL_CELL_LIMITS.min, Math.min(PIXEL_CELL_LIMITS.max, raw));
}

/**
 * How pixelated a point is, from 0 (crisp) to 1 (full square blocks).
 * Full inside the core, easing smoothly to 0 at the rim, so the edge reads fuzzy.
 */
export function pixelMix(distancePx: number, radiusPx: number): number {
  if (radiusPx <= 0 || distancePx >= radiusPx) return 0;
  const inner = radiusPx * (1 - PIXEL_FEATHER);
  if (distancePx <= inner) return 1;
  return 1 - smoothstep((distancePx - inner) / (radiusPx - inner));
}

/**
 * How far a touch pushes a block outward, in CSS pixels, on top of its usual drift.
 * Blocks under the thumb open into a ring around it; blocks at the rim stay put.
 */
export function thumbSpread(distancePx: number, radiusPx: number): number {
  if (radiusPx <= 0) return 0;
  return PIXEL_THUMB_CLEARANCE * clamp01(1 - distancePx / radiusPx);
}

/**
 * Side of the square drawn for a cell, as a fraction of the cell.
 * Covered cells are fat blocks; partly covered edge cells are smaller, which keeps the mosaic fuzzy.
 */
export function pixelFill(coverage: number): number {
  if (coverage < PIXEL_COVERAGE_MIN) return 0;
  return 0.62 + 0.38 * smoothstep((coverage - PIXEL_COVERAGE_MIN) / (0.7 - PIXEL_COVERAGE_MIN));
}

/** Repeatable 0 to 1 noise for a cell, so blocks keep their color and layer between frames. */
export function pixelHash(col: number, row: number, seed: number): number {
  const value = Math.sin(col * 12.9898 + row * 78.233 + seed * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

/** Bone or gold, fixed per cell. */
export function pixelColor(col: number, row: number): string {
  const palette = pixelHash(col, row, 1) < PIXEL_GOLD_SHARE ? PIXEL_GOLDS : PIXEL_INKS;
  const shade = pixelHash(col, row, 2);
  return palette[shade < 0.55 ? 0 : shade < 0.8 ? 1 : 2];
}

/**
 * Lift at which one quarter of a cell's crisp ink is masked away.
 * Each quarter has its own threshold, so letters break up and heal in small squares.
 */
export function pixelBite(subCol: number, subRow: number): number {
  return 0.05 + 0.4 * pixelHash(subCol, subRow, 3);
}

/** Seconds into the intro at which a coarse block appears: a ragged left-to-right sweep. */
export function introStart(blockCol: number, blockRow: number, progressX: number): number {
  return clamp01(progressX) * INTRO_SWEEP + pixelHash(blockCol, blockRow, 4) * INTRO_JITTER;
}

export interface PixelControls {
  /** Move the lifted patch with the pointer. */
  readonly move: (clientX: number, clientY: number, pointerType?: string) => void;
  /** Send a ring of blocks jumping out from a point. */
  readonly pop: (clientX: number, clientY: number) => void;
  /** Let the pixels drop back into the crisp wordmark. */
  readonly rest: () => void;
  readonly destroy: () => void;
}

interface Cell {
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly fill: number;
  readonly layer: number;
  readonly color: string;
  readonly gold: boolean;
  readonly jitterX: number;
  readonly jitterY: number;
  /** Spring speed multiplier, so neighbors never land together. */
  readonly pace: number;
  /** Intro time at which the cell drops from its coarse block. */
  readonly release: number;
  /** Lift thresholds of the four quarters, row by row. */
  readonly bites: readonly number[];
  released: boolean;
  lift: number;
  velocity: number;
  /** Outward push from a touch, in CSS pixels. Always 0 for a mouse. */
  spread: number;
  dirX: number;
  dirY: number;
}

interface Block {
  readonly x: number;
  readonly y: number;
  readonly side: number;
  readonly color: string;
  readonly from: number;
  readonly until: number;
}

interface Grid {
  readonly cell: number;
  readonly pad: number;
  readonly originX: number;
  readonly originY: number;
  readonly width: number;
  /** Cells with ink, lowest layer first. */
  readonly cells: Cell[];
  readonly blocks: Block[];
}

interface Wave {
  readonly x: number;
  readonly y: number;
  front: number;
}

function svgNode<K extends keyof SVGElementTagNameMap>(name: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG_NS, name);
}

/** Average ink under each cell, bled softly into its neighbors so edges stay chunky. */
function sampleCoverage(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  frame: { cols: number; rows: number; originX: number; originY: number; cell: number },
): Float32Array {
  const { cols, rows, originX, originY, cell } = frame;
  const raw = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = Math.max(0, Math.floor(originX + col * cell));
      const y0 = Math.max(0, Math.floor(originY + row * cell));
      const x1 = Math.min(width, Math.ceil(originX + (col + 1) * cell));
      const y1 = Math.min(height, Math.ceil(originY + (row + 1) * cell));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          sum += data[(y * width + x) * 4 + 3] ?? 0;
          count++;
        }
      }
      raw[row * cols + col] = count ? sum / count / 255 : 0;
    }
  }
  const bled = new Float32Array(raw);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let best = raw[row * cols + col] ?? 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = row + dr;
          const c = col + dc;
          if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
          best = Math.max(best, (raw[r * cols + c] ?? 0) * (dr === 0 || dc === 0 ? 0.45 : 0.22));
        }
      }
      bled[row * cols + col] = best;
    }
  }
  return bled;
}

function buildGrid(data: Uint8ClampedArray, width: number, height: number, pad: number): Grid {
  const cell = pixelCellSize(width);
  // One spare cell all round catches ink that bleeds past the wordmark box.
  const cols = Math.ceil(width / cell) + 3;
  const rows = Math.ceil(height / cell) + 3;
  const originX = (width - cols * cell) / 2;
  const originY = (height - rows * cell) / 2;
  const coverage = sampleCoverage(data, width, height, { cols, rows, originX, originY, cell });
  const at = (col: number, row: number) =>
    col < cols && row < rows ? (coverage[row * cols + col] ?? 0) : 0;
  const startOf = (col: number, row: number) => {
    const blockCol = Math.floor(col / INTRO_BLOCK);
    return introStart(
      blockCol,
      Math.floor(row / INTRO_BLOCK),
      (blockCol * INTRO_BLOCK) / Math.max(1, cols - INTRO_BLOCK),
    );
  };

  const cells: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const ink = at(col, row);
      if (ink <= 0.002) continue;
      const layerNoise = pixelHash(col, row, 5);
      cells.push({
        col,
        row,
        x: originX + (col + 0.5) * cell,
        y: originY + (row + 0.5) * cell,
        fill: pixelFill(ink),
        layer: layerNoise < 0.4 ? 0 : layerNoise < 0.75 ? 1 : 2,
        color: pixelColor(col, row),
        gold: pixelHash(col, row, 1) < PIXEL_GOLD_SHARE,
        jitterX: pixelHash(col, row, 6) * 2 - 1,
        jitterY: pixelHash(col, row, 7) * 2 - 1,
        pace: 0.65 + pixelHash(col, row, 8) * 0.7,
        release: startOf(col, row) + INTRO_STAGE * 2 + pixelHash(col, row, 9) * INTRO_HOLD,
        bites: [0, 1, 2, 3].map((i) => pixelBite(col * 2 + (i % 2), row * 2 + (i >> 1))),
        released: false,
        lift: 0,
        velocity: 0,
        spread: 0,
        dirX: 0,
        dirY: 0,
      });
    }
  }
  cells.sort((a, b) => a.layer - b.layer);

  // Two coarse layers of the mosaic, shown one after the other in the intro.
  const blocks: Block[] = [];
  for (const [stage, span] of [INTRO_BLOCK, INTRO_BLOCK / 2].entries()) {
    for (let row = 0; row < rows; row += span) {
      for (let col = 0; col < cols; col += span) {
        let sum = 0;
        for (let r = 0; r < span; r++) {
          for (let c = 0; c < span; c++) sum += at(col + c, row + r);
        }
        const ink = sum / (span * span);
        if (ink < 0.12) continue;
        const from = startOf(col, row) + stage * INTRO_STAGE;
        blocks.push({
          x: originX + (col + span / 2) * cell,
          y: originY + (row + span / 2) * cell,
          side: span * cell * Math.min(1, 0.4 + ink * 0.8),
          color: pixelColor(col + stage * 101, row),
          from,
          until: from + INTRO_STAGE,
        });
      }
    }
  }
  return { cell, pad, originX, originY, width, cells, blocks };
}

/**
 * Draws the lifted blocks on a canvas over the wordmark, and masks the crisp letters out
 * from under them quarter-cell by quarter-cell. Plays the intro first, then calls `onSettled`.
 */
export function attachPixelation(
  host: HTMLElement,
  svg: SVGSVGElement,
  onSettled: () => void,
): PixelControls | null {
  const wordmark = svg.querySelector<SVGGElement>('#origin-wordmark');
  if (!wordmark) return null;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.pixels = 'true';
  Object.assign(canvas.style, { position: 'absolute', pointerEvents: 'none', display: 'block' });
  const context = canvas.getContext('2d');
  if (!context) return null;
  host.appendChild(canvas);

  // Hard-edged mask: white keeps the crisp letters, black squares bite them away.
  const mask = svgNode('mask');
  mask.id = MASK_ID;
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  const keep = svgNode('rect');
  for (const node of [mask, keep]) {
    node.setAttribute('x', '-60');
    node.setAttribute('y', '-60');
    node.setAttribute('width', '555');
    node.setAttribute('height', '303');
  }
  // Nothing shows until the letter ink has been sampled and the intro can start.
  keep.setAttribute('fill', '#000');
  const bites = svgNode('path');
  bites.setAttribute('fill', '#000');
  bites.setAttribute('shape-rendering', 'crispEdges');
  mask.append(keep, bites);
  let defs = svg.querySelector('defs');
  if (!defs) {
    defs = svgNode('defs');
    svg.insertBefore(defs, svg.firstChild);
  }
  defs.append(mask);
  wordmark.setAttribute('mask', `url(#${MASK_ID})`);

  let grid: Grid | null = null;
  let gridKey = '';
  let rasterToken = 0;
  let introTime = 0;
  let introDone = false;
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, inside: false, touch: false };
  let waves: Wave[] = [];
  let frame = 0;
  let lastTime = 0;
  let destroyed = false;

  const dprOf = () => Math.min(2, window.devicePixelRatio || 1);
  const padOf = (svgWidth: number) => Math.ceil(pixelCellSize(Math.max(1, svgWidth)) * 12);
  const radiusOf = (cell: number) =>
    cell * PIXEL_RADIUS_CELLS * (pointer.touch ? PIXEL_TOUCH_RADIUS_SCALE : 1);

  const finishIntro = () => {
    if (introDone) return;
    introDone = true;
    keep.setAttribute('fill', '#fff');
    for (const cell of grid?.cells ?? []) cell.released = true;
    onSettled();
  };

  const place = () => {
    const hostRect = host.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    const pad = padOf(svgRect.width);
    canvas.style.left = `${String(svgRect.left - hostRect.left - pad)}px`;
    canvas.style.top = `${String(svgRect.top - hostRect.top - pad)}px`;
    canvas.style.width = `${String(svgRect.width + pad * 2)}px`;
    canvas.style.height = `${String(svgRect.height + pad * 2)}px`;
    return svgRect;
  };

  const rasterize = (svgRect: DOMRect) => {
    const dpr = dprOf();
    const width = Math.max(1, Math.round(svgRect.width));
    const height = Math.max(1, Math.round(svgRect.height));
    const key = `${String(width)}x${String(height)}@${String(dpr)}`;
    if (key === gridKey) return;
    gridKey = key;
    const token = ++rasterToken;

    const pad = padOf(width);
    canvas.width = Math.round((width + pad * 2) * dpr);
    canvas.height = Math.round((height + pad * 2) * dpr);

    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.querySelector('#origin-fusion')?.remove();
    clone.querySelector('#origin-outline')?.remove();
    clone.querySelectorAll('mask').forEach((node) => {
      node.remove();
    });
    const cloneWordmark = clone.querySelector<SVGGElement>('#origin-wordmark');
    cloneWordmark?.removeAttribute('mask');
    cloneWordmark?.querySelectorAll<SVGPathElement>('.origin-letter').forEach((letter) => {
      letter.removeAttribute('style');
      letter.removeAttribute('opacity');
    });
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }),
    );
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (destroyed || token !== rasterToken) return;
      const sample = document.createElement('canvas');
      sample.width = width;
      sample.height = height;
      const sampleContext = sample.getContext('2d', { willReadFrequently: true });
      if (!sampleContext) {
        finishIntro();
        return;
      }
      sampleContext.drawImage(image, 0, 0, width, height);
      const data = sampleContext.getImageData(0, 0, width, height).data;
      const resized = grid !== null;
      grid = buildGrid(data, width, height, pad);
      if (introDone) for (const cell of grid.cells) cell.released = true;
      else if (resized) finishIntro();
      requestDraw();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      // Without samples there are no pixels, so show the plain letters.
      if (!destroyed) finishIntro();
    };
    image.src = url;
  };

  const layout = () => {
    const svgRect = place();
    if (svgRect.width > 0) rasterize(svgRect);
  };

  /** Advances every block. Returns true while anything is still moving. */
  const step = (current: Grid, dt: number, time: number): boolean => {
    let moving = !introDone || waves.length > 0 || pointer.inside;
    const { cell: size } = current;
    const radius = radiusOf(size);
    const ease = 1 - Math.exp(-dt / 0.08);
    const fronts = waves.map((wave) => ({ wave, before: wave.front }));
    for (const wave of waves) wave.front += WAVE_SPEED * dt;

    for (const cell of current.cells) {
      if (!cell.released) {
        if (introTime < cell.release) continue;
        cell.released = true;
        cell.lift = 1;
      }
      let target = 0;
      if (pointer.inside) {
        const dx = cell.x - pointer.x;
        const dy = cell.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        target = pixelMix(distance, radius);
        if (target > 0) {
          const spread = pointer.touch ? thumbSpread(distance, radius) : 0;
          cell.spread += (spread - cell.spread) * ease;
          // Held blocks bob a little, each in its own time.
          target *= 1 + 0.16 * Math.sin(time * 0.003 * cell.pace + cell.jitterX * 9);
          cell.dirX += (dx / Math.max(1, distance) - cell.dirX) * ease;
          cell.dirY += (dy / Math.max(1, distance) - cell.dirY) * ease;
        }
      }
      for (const { wave, before } of fronts) {
        const dx = cell.x - wave.x;
        const dy = cell.y - wave.y;
        const distance = Math.hypot(dx, dy);
        const reach = distance / size;
        if (reach < before || reach >= wave.front || reach > WAVE_REACH) continue;
        cell.velocity += WAVE_KICK * (1 - (reach / WAVE_REACH) * 0.75);
        cell.dirX = dx / Math.max(1, distance);
        cell.dirY = dy / Math.max(1, distance);
      }
      if (target === 0 && cell.lift === 0 && cell.velocity === 0) continue;
      // Quick to jump, slower and bouncier to fall back.
      const stiffness = (target > cell.lift ? 260 : 62) * cell.pace;
      const damping = 2 * (target > cell.lift ? 0.6 : 0.5) * Math.sqrt(stiffness);
      cell.velocity += ((target - cell.lift) * stiffness - cell.velocity * damping) * dt;
      cell.lift = Math.min(MAX_LIFT, cell.lift + cell.velocity * dt);
      if (cell.lift <= 0) {
        cell.lift = 0;
        cell.velocity = cell.velocity < -1.2 ? -cell.velocity * 0.35 : 0;
      } else if (target === 0 && cell.lift < 0.01 && Math.abs(cell.velocity) < 0.05) {
        cell.lift = 0;
        cell.velocity = 0;
      }
      if (cell.lift > 0 || cell.velocity !== 0) moving = true;
      else cell.spread = 0;
    }
    waves = waves.filter((wave) => wave.front < WAVE_REACH);
    return moving;
  };

  const drawMask = (current: Grid) => {
    // Cells the intro has not released yet stay fully hidden.
    const units = svg.viewBox.baseVal.width / current.width;
    const half = (current.cell / 2) * units;
    const side = (half + 0.12).toFixed(2);
    let path = '';
    for (const cell of current.cells) {
      if (cell.released && cell.lift <= 0.05) continue;
      const left = (current.originX + cell.col * current.cell) * units;
      const top = (current.originY + cell.row * current.cell) * units;
      cell.bites.forEach((bite, i) => {
        if (cell.released && cell.lift <= bite) return;
        const x = (left + (i % 2) * half - 0.06).toFixed(2);
        const y = (top + (i >> 1) * half - 0.06).toFixed(2);
        path += `M${x} ${y}h${side}v${side}h-${side}z`;
      });
    }
    keep.setAttribute('fill', '#fff');
    bites.setAttribute('d', path);
    if (path) wordmark.setAttribute('mask', `url(#${MASK_ID})`);
    else wordmark.removeAttribute('mask');
  };

  const draw = (current: Grid) => {
    const dpr = dprOf();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(dpr, 0, 0, dpr, current.pad * dpr, current.pad * dpr);
    const { cell: size } = current;
    // Positions and sizes step in quarter cells, so even the motion is pixelated.
    const notch = size / 4;
    const snap = (value: number) => Math.round(value / notch) * notch;

    if (!introDone) {
      for (const block of current.blocks) {
        if (introTime < block.from || introTime >= block.until) continue;
        const age = (introTime - block.from) / INTRO_STAGE;
        const side = snap(block.side * (1 + 0.35 * (1 - smoothstep(age * 1.6))));
        context.fillStyle = block.color;
        context.fillRect(block.x - side / 2, block.y - side / 2, side, side);
      }
    }

    for (let layer = 0; layer < PIXEL_LAYERS.length; layer++) {
      const rise = PIXEL_LAYERS[layer] ?? 1;
      for (const pass of ['shadow', 'face'] as const) {
        for (const cell of current.cells) {
          if (cell.layer !== layer || cell.lift <= 0 || cell.fill <= 0) continue;
          // Edge blocks leave early, so no dotted outline lingers around the letters.
          if (cell.fill < 0.9 && cell.lift < 0.3) continue;
          const height = cell.lift * rise;
          const grow = Math.min(1, Math.ceil((cell.lift / 0.4) * 4) / 4);
          const side = Math.max(notch, snap(size * cell.fill * grow * (1 + 0.3 * height)));
          const drift = size * height;
          const spread = cell.spread * Math.min(1, cell.lift);
          const x =
            snap(
              cell.dirX * spread +
                drift * (cell.dirX * 1.1 + cell.jitterX * 0.8) +
                pointer.vx * cell.lift * 0.4,
            ) +
            cell.x -
            side / 2;
          const y =
            snap(
              cell.dirY * spread +
                drift * (cell.dirY * 1.1 + cell.jitterY * 0.8 - 0.45) +
                pointer.vy * cell.lift * 0.4,
            ) +
            cell.y -
            side / 2;
          if (pass === 'shadow') {
            const drop = snap(size * 0.55 * height);
            if (drop <= 0) continue;
            context.fillStyle = 'rgb(8 9 10 / 0.55)';
            context.fillRect(x + drop, y + drop, side, side);
            continue;
          }
          context.fillStyle = cell.color;
          context.fillRect(x, y, side, side);
          if (cell.gold && side > notch * 2) {
            // A square glint and a shaded foot make the gold read as metal.
            context.fillStyle = '#fff0c2';
            context.fillRect(x, y, notch, notch);
            context.fillStyle = 'rgb(96 52 8 / 0.45)';
            context.fillRect(x, y + side - notch / 2, side, notch / 2);
          }
        }
      }
    }
  };

  const tick = (time: number) => {
    frame = 0;
    const dt = lastTime ? Math.min(1 / 30, (time - lastTime) / 1000) : 1 / 60;
    lastTime = time;
    if (!grid) return;
    if (!introDone) introTime += dt;
    pointer.vx *= Math.exp(-dt / 0.14);
    pointer.vy *= Math.exp(-dt / 0.14);
    const moving = step(grid, dt, time);
    if (!introDone && introTime >= INTRO_END) finishIntro();
    drawMask(grid);
    draw(grid);
    if (moving) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  };

  function requestDraw() {
    if (frame || destroyed) return;
    frame = requestAnimationFrame(tick);
  }

  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(svg);

  return {
    move(clientX, clientY, pointerType) {
      pointer.touch = pointerType === 'touch';
      const rect = svg.getBoundingClientRect();
      const margin = radiusOf(pixelCellSize(rect.width));
      const near =
        clientX >= rect.left - margin &&
        clientX <= rect.right + margin &&
        clientY >= rect.top - margin &&
        clientY <= rect.bottom + margin;
      if (!near && !pointer.inside) return;
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (near && pointer.inside) {
        pointer.vx = Math.max(-45, Math.min(45, (x - pointer.x) * 0.7 + pointer.vx * 0.3));
        pointer.vy = Math.max(-45, Math.min(45, (y - pointer.y) * 0.7 + pointer.vy * 0.3));
      }
      pointer.x = x;
      pointer.y = y;
      pointer.inside = near;
      requestDraw();
    },
    pop(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      waves.push({ x: clientX - rect.left, y: clientY - rect.top, front: 0 });
      requestDraw();
    },
    rest() {
      pointer.inside = false;
      requestDraw();
    },
    destroy() {
      destroyed = true;
      if (frame) cancelAnimationFrame(frame);
      rasterToken++;
      observer.disconnect();
      wordmark.removeAttribute('mask');
      mask.remove();
      canvas.remove();
    },
  };
}
