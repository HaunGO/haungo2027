/**
 * Pointer pixelation for 003 Pixel.
 * Near the pointer the crisp Georgia lockup breaks into big, fat, square pixels:
 * a chunky mosaic sampled from the real letter ink, fuzzy at its rim.
 */

/** Side of each square pixel, as a fraction of the lockup's rendered width. */
export const PIXEL_CELL_RATIO = 1 / 20;

/** Smallest and largest square pixel, in CSS pixels. */
export const PIXEL_CELL_LIMITS = { min: 14, max: 50 } as const;

/** Radius of the pixelated disc around the pointer, in square pixels. */
export const PIXEL_RADIUS_CELLS = 6.4;

/** Share of that radius, measured in from the rim, that fades from crisp to fully pixelated. */
export const PIXEL_FEATHER = 0.55;

/** Alpha coverage below which a cell counts as empty. */
export const PIXEL_COVERAGE_MIN = 0.08;

export const PIXEL_INK = '#e9e5dd';

/** Seconds for the pixel disc to swell in, and to ease back out. */
const ENTER_TIME = 0.22;
const LEAVE_TIME = 0.55;

const SVG_NS = 'http://www.w3.org/2000/svg';
const MASK_ID = 'pixel-mask-003';
const FADE_ID = 'pixel-mask-fade-003';

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** Side of one square pixel for a lockup this wide, in CSS pixels. */
export function pixelCellSize(lockupWidthPx: number): number {
  const raw = lockupWidthPx * PIXEL_CELL_RATIO;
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
 * Side of the square drawn for a cell, as a fraction of the cell.
 * Covered cells are fat blocks; partly covered edge cells are smaller, which keeps the mosaic fuzzy.
 */
export function pixelFill(coverage: number): number {
  if (coverage < PIXEL_COVERAGE_MIN) return 0;
  return 0.62 + 0.38 * smoothstep((coverage - PIXEL_COVERAGE_MIN) / (0.7 - PIXEL_COVERAGE_MIN));
}

export interface PixelControls {
  /** Move the pixel disc with the pointer. */
  readonly move: (clientX: number, clientY: number) => void;
  /** Ease the pixels back to the crisp lockup. */
  readonly rest: () => void;
  readonly destroy: () => void;
}

interface Grid {
  readonly cell: number;
  readonly cols: number;
  readonly rows: number;
  readonly originX: number;
  readonly originY: number;
  readonly width: number;
  readonly coverage: Float32Array;
}

function svgNode<K extends keyof SVGElementTagNameMap>(name: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG_NS, name);
}

/**
 * Draws chunky squares on a canvas over the lockup and masks the crisp letters
 * out of the same disc, so the letters dissolve into pixels under the pointer.
 */
export function attachPixelation(host: HTMLElement, svg: SVGSVGElement): PixelControls | null {
  const lockup = svg.querySelector<SVGGElement>('#origin-lockup');
  if (!lockup) return null;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.pixels = 'true';
  Object.assign(canvas.style, { position: 'absolute', pointerEvents: 'none', display: 'block' });
  host.appendChild(canvas);
  const context = canvas.getContext('2d');
  if (!context) {
    canvas.remove();
    return null;
  }

  // Soft-edged mask: white keeps the crisp letters, the hole lets the pixels show.
  const mask = svgNode('mask');
  mask.id = MASK_ID;
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('x', '-60');
  mask.setAttribute('y', '-60');
  mask.setAttribute('width', '555');
  mask.setAttribute('height', '303');
  const keep = svgNode('rect');
  for (const [name, value] of [
    ['x', '-60'],
    ['y', '-60'],
    ['width', '555'],
    ['height', '303'],
    ['fill', '#fff'],
  ] as const) {
    keep.setAttribute(name, value);
  }
  const gradient = svgNode('radialGradient');
  gradient.id = FADE_ID;
  const stops: readonly (readonly [string, '0' | '1'])[] = [
    ['0%', '0'],
    [String(Math.round((1 - PIXEL_FEATHER) * 100)) + '%', '0'],
    ['100%', '1'],
  ];
  for (const [offset, opacity] of stops) {
    const stop = svgNode('stop');
    stop.setAttribute('offset', offset);
    // Black hides the crisp letters, white keeps them.
    stop.setAttribute('stop-color', opacity === '0' ? '#000' : '#fff');
    gradient.appendChild(stop);
  }
  const hole = svgNode('circle');
  hole.setAttribute('r', '0');
  hole.setAttribute('fill', 'url(#' + FADE_ID + ')');
  mask.append(keep, hole);
  let defs = svg.querySelector('defs');
  if (!defs) {
    defs = svgNode('defs');
    svg.insertBefore(defs, svg.firstChild);
  }
  defs.append(gradient, mask);

  let grid: Grid | null = null;
  let gridKey = '';
  let rasterToken = 0;

  const pointer = { x: -1e4, y: -1e4, inside: false };
  let amount = 0;
  let frame = 0;
  let lastTime = 0;
  let destroyed = false;

  const dprOf = () => Math.min(2, window.devicePixelRatio || 1);

  const place = () => {
    const hostRect = host.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    canvas.style.left = String(svgRect.left - hostRect.left) + 'px';
    canvas.style.top = String(svgRect.top - hostRect.top) + 'px';
    canvas.style.width = String(svgRect.width) + 'px';
    canvas.style.height = String(svgRect.height) + 'px';
    return svgRect;
  };

  const rasterize = (svgRect: DOMRect) => {
    const dpr = dprOf();
    const width = Math.max(1, Math.round(svgRect.width));
    const height = Math.max(1, Math.round(svgRect.height));
    const key = [String(width), 'x', String(height), '@', String(dpr)].join('');
    if (key === gridKey) return;
    gridKey = key;
    const token = ++rasterToken;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.querySelector('#origin-fusion')?.remove();
    clone.querySelector('#origin-outline')?.remove();
    clone.querySelectorAll('mask').forEach((node) => {
      node.remove();
    });
    const cloneLockup = clone.querySelector<SVGGElement>('#origin-lockup');
    cloneLockup?.removeAttribute('mask');
    cloneLockup?.querySelectorAll<SVGPathElement>('.origin-letter').forEach((letter) => {
      letter.style.opacity = '1';
      letter.style.transform = 'none';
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
      if (!sampleContext) return;
      sampleContext.drawImage(image, 0, 0, width, height);
      const data = sampleContext.getImageData(0, 0, width, height).data;

      const cell = pixelCellSize(width);
      // Center the grid on the lockup so the squares sit evenly across it.
      const cols = Math.ceil(width / cell) + 1;
      const rows = Math.ceil(height / cell) + 1;
      const originX = (width - cols * cell) / 2;
      const originY = (height - rows * cell) / 2;
      const coverage = new Float32Array(cols * rows);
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
          coverage[row * cols + col] = count ? sum / count / 255 : 0;
        }
      }
      grid = { cell, cols, rows, originX, originY, width, coverage };
      requestDraw();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
    };
    image.src = url;
  };

  const layout = () => {
    const svgRect = place();
    if (svgRect.width > 0) rasterize(svgRect);
  };

  const clearMask = () => {
    if (lockup.getAttribute('mask') === 'url(#' + MASK_ID + ')') lockup.removeAttribute('mask');
  };

  const draw = () => {
    const dpr = dprOf();
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!grid || amount <= 0.001) {
      clearMask();
      return;
    }

    const { cell, cols, rows, originX, originY, width, coverage } = grid;
    const radius = cell * PIXEL_RADIUS_CELLS * amount;
    context.fillStyle = PIXEL_INK;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const fill = pixelFill(coverage[row * cols + col] ?? 0);
        if (fill <= 0) continue;
        const cx = originX + (col + 0.5) * cell;
        const cy = originY + (row + 0.5) * cell;
        const mix = pixelMix(Math.hypot(cx - pointer.x, cy - pointer.y), radius);
        if (mix <= 0) continue;
        // Squares swell from small to full size as the disc reaches them.
        const side = cell * fill * (0.35 + 0.65 * mix) + 0.6;
        context.globalAlpha = Math.min(1, mix * 1.6);
        context.fillRect(cx - side / 2, cy - side / 2, side, side);
      }
    }
    context.globalAlpha = 1;

    const rect = svg.getBoundingClientRect();
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const center = new DOMPoint(rect.left + pointer.x, rect.top + pointer.y).matrixTransform(
      ctm.inverse(),
    );
    const unitsPerPx = svg.viewBox.baseVal.width / Math.max(1, width);
    hole.setAttribute('cx', center.x.toFixed(2));
    hole.setAttribute('cy', center.y.toFixed(2));
    hole.setAttribute('r', (radius * unitsPerPx).toFixed(2));
    lockup.setAttribute('mask', 'url(#' + MASK_ID + ')');
  };

  const tick = (time: number) => {
    frame = 0;
    const dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 1 / 60;
    lastTime = time;
    const target = pointer.inside ? 1 : 0;
    const tau = target > amount ? ENTER_TIME : LEAVE_TIME;
    amount += (target - amount) * (1 - Math.exp(-dt / tau));
    if (Math.abs(target - amount) < 0.004) amount = target;
    draw();
    if (amount !== target) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  };

  function requestDraw() {
    if (frame || destroyed) return;
    frame = requestAnimationFrame(tick);
  }

  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(svg);
  void document.fonts.ready.then(() => {
    if (!destroyed) layout();
  });

  return {
    move(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      const margin = pixelCellSize(rect.width) * PIXEL_RADIUS_CELLS;
      const near =
        clientX >= rect.left - margin &&
        clientX <= rect.right + margin &&
        clientY >= rect.top - margin &&
        clientY <= rect.bottom + margin;
      // Keep the last spot while easing out, so the disc fades where it was.
      if (near) {
        pointer.x = clientX - rect.left;
        pointer.y = clientY - rect.top;
      }
      pointer.inside = near;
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
      clearMask();
      mask.remove();
      gradient.remove();
      canvas.remove();
    },
  };
}
