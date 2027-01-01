import gsap from 'gsap';

/** Band width, in wordmark viewBox units (435×183). */
const BAND = 150;

/** One pass of light: seconds, and where the band's center starts and ends. */
const SWEEP_TIME = 1.2;
const TRAVEL = { from: -75, to: 605 } as const;
const SLANT = -20;

const LIGHT_ID = 'untitled-sweep';

/** Offset, color and opacity across the band: deep gold that stands out on ivory, around a white-hot core. */
const LIGHT = [
  ['0', '#c98a0c', '0'],
  ['0.2', '#d1920f', '0.9'],
  ['0.36', '#f0b92a', '1'],
  ['0.45', '#ffe58a', '1'],
  ['0.49', '#ffffff', '1'],
  ['0.53', '#ffffff', '1'],
  ['0.57', '#ffe58a', '1'],
  ['0.66', '#f0b92a', '1'],
  ['0.82', '#d1920f', '0.9'],
  ['1', '#c98a0c', '0'],
] as const;

export interface SheenControls {
  /** Hide the light at once and ignore the pointer. */
  readonly pause: () => void;
  readonly resume: () => void;
  readonly destroy: () => void;
}

/** Sweeps a slanted band of light across the whole mark, once per pointer visit. */
export function attachSheen(
  host: HTMLElement,
  svg: SVGSVGElement,
  letters: readonly SVGPathElement[],
): SheenControls {
  const make = <K extends keyof SVGElementTagNameMap>(name: K) =>
    document.createElementNS('http://www.w3.org/2000/svg', name);

  const defs = make('defs');
  const light = make('linearGradient');
  light.id = LIGHT_ID;
  light.setAttribute('gradientUnits', 'userSpaceOnUse');
  light.setAttribute('x1', '0');
  light.setAttribute('x2', String(BAND));
  for (const [offset, color, opacity] of LIGHT) {
    const stop = make('stop');
    stop.setAttribute('offset', offset);
    stop.setAttribute('stop-color', color);
    stop.setAttribute('stop-opacity', opacity);
    light.appendChild(stop);
  }
  defs.appendChild(light);

  const layer = make('g');
  layer.dataset.sweep = 'true';
  layer.setAttribute('pointer-events', 'none');
  layer.setAttribute('visibility', 'hidden');
  const glyphs = letters.map((letter) => {
    const glyph = make('path');
    glyph.setAttribute('d', letter.getAttribute('d') ?? '');
    glyph.setAttribute('fill', `url(#${LIGHT_ID})`);
    layer.appendChild(glyph);
    return { glyph, letter };
  });
  svg.append(defs, layer);

  let sweep: gsap.core.Tween | null = null;
  let paused = false;
  let swept = false;
  const band = { x: 0 };

  const paint = () => {
    light.setAttribute(
      'gradientTransform',
      `translate(${band.x.toFixed(2)} 0) skewX(${String(SLANT)}) translate(${String(-BAND / 2)} 0)`,
    );
    // The letters lean toward the pointer, so the light rides on their current pose.
    for (const { glyph, letter } of glyphs) {
      glyph.style.cssText = letter.style.cssText;
      const transform = letter.getAttribute('transform');
      if (transform) glyph.setAttribute('transform', transform);
      else glyph.removeAttribute('transform');
    }
  };

  const stop = () => {
    sweep?.kill();
    sweep = null;
    layer.setAttribute('visibility', 'hidden');
  };

  const onPointerMove = () => {
    if (paused || swept) return;
    swept = true;
    if (sweep) return;
    layer.setAttribute('visibility', 'visible');
    sweep = gsap.fromTo(
      band,
      { x: TRAVEL.from },
      { x: TRAVEL.to, duration: SWEEP_TIME, ease: 'sine.inOut', onUpdate: paint, onComplete: stop },
    );
    paint();
  };
  // Leaving the mark arms the next sweep.
  const onPointerLeave = () => {
    swept = false;
  };

  host.addEventListener('pointermove', onPointerMove);
  host.addEventListener('pointerleave', onPointerLeave);

  return {
    pause() {
      paused = true;
      stop();
    },
    resume() {
      paused = false;
    },
    destroy() {
      stop();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      layer.remove();
      defs.remove();
    },
  };
}
