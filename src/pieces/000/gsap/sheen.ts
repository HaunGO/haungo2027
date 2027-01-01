import gsap from 'gsap';

const LIGHT_ID = 'start-sheen';
const BAND = 116;
const SWEEP_TIME = 1.75;
const TRAVEL = { from: -55, to: 490 } as const;
const SLANT = -18;

const LIGHT = [
  ['0', '#ffffff', '0'],
  ['0.34', '#ffffff', '0.22'],
  ['0.5', '#ffffff', '0.92'],
  ['0.66', '#ffffff', '0.22'],
  ['1', '#ffffff', '0'],
] as const;

export interface SheenSweep {
  readonly timeline: gsap.core.Timeline;
  readonly destroy: () => void;
}

/** One ivory highlight that sweeps the settled wordmark, clipped to the mark shape. */
export function createSheenSweep(
  svg: SVGSVGElement,
  letters: readonly SVGPathElement[],
): SheenSweep {
  const make = <K extends keyof SVGElementTagNameMap>(name: K) =>
    document.createElementNS('http://www.w3.org/2000/svg', name);

  svg.querySelector(`#${LIGHT_ID}`)?.parentElement?.remove();
  svg.querySelector('[data-sheen]')?.remove();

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
  layer.dataset.sheen = 'true';
  layer.setAttribute('pointer-events', 'none');
  layer.setAttribute('visibility', 'hidden');
  for (const letter of letters) {
    const glyph = make('path');
    glyph.setAttribute('d', letter.getAttribute('d') ?? '');
    glyph.setAttribute('fill', `url(#${LIGHT_ID})`);
    layer.appendChild(glyph);
  }
  svg.append(defs, layer);

  const band = { x: TRAVEL.from };
  const paint = () => {
    light.setAttribute(
      'gradientTransform',
      `translate(${band.x.toFixed(2)} 0) skewX(${String(SLANT)}) translate(${String(-BAND / 2)} 0)`,
    );
  };

  const timeline = gsap.timeline({
    paused: true,
    onStart: () => {
      layer.setAttribute('visibility', 'visible');
      paint();
    },
    onComplete: () => {
      layer.setAttribute('visibility', 'hidden');
    },
  });
  timeline.fromTo(
    band,
    { x: TRAVEL.from },
    { x: TRAVEL.to, duration: SWEEP_TIME, ease: 'sine.inOut', onUpdate: paint },
  );

  return {
    timeline,
    destroy() {
      timeline.kill();
      layer.remove();
      defs.remove();
    },
  };
}
