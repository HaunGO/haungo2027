import gsap from 'gsap';
import {
  MAGNET_COLOR_DURATION,
  MAGNET_EXTRUDE_X,
  MAGNET_EXTRUDE_Y,
  MAGNET_GOLD_LAYER_ID,
  MAGNET_LIGHT_ID,
  MAGNET_RADIUS_PX,
  magnetRadius,
  MAGNET_REST,
  MAGNET_SHEEN_ID,
  MAGNET_SHEEN_LAYER_ID,
  MAGNET_SHEEN_OPACITY,
  magnetGoldAmount,
  magnetPose,
  magnetPull,
  sheenBand,
  touchPose,
} from '../magnet';

export interface LetterMagnet {
  readonly pause: () => void;
  readonly resume: () => void;
  readonly destroy: () => void;
}

/**
 * The intro is a pointer of our own, rolled along HAUNGO and then .net, in wordmark viewBox units.
 * It keeps to the outside of each line, out of reach of the other one.
 */
const INTRO_PASSES = [
  { from: -60, to: 500, y: 20, duration: 2.1 },
  { from: 175, to: 500, y: 165, duration: 1.3 },
] as const;
/** Reach of that pointer, as a share of the word: one letter and its neighbors. */
const INTRO_REACH = 0.26;
/** Where a letter waits, unseen, until the pointer first reaches it. */
const INTRO_START = { x: 26, y: 18, rotation: 10, scaleX: 0.86, scaleY: 0.86, opacity: 0 } as const;
/** Seconds for the last letters to ease home. */
const INTRO_REST = 0.5;

interface LetterDriver {
  readonly node: Element;
  readonly gold: Element | null;
  readonly extrude: Element | null;
  readonly sheen: Element | null;
  readonly x: (value: number) => void;
  readonly y: (value: number) => void;
  readonly rotation: (value: number) => void;
  readonly scaleX: (value: number) => void;
  readonly scaleY: (value: number) => void;
  readonly goldOpacity: (value: number) => void;
  readonly extrudeOpacity: (value: number) => void;
  readonly sheenOpacity: (value: number) => void;
}

const idleOpacity = () => undefined;

function svgUnitsPerPixel(svg: SVGSVGElement): number {
  const ctm = svg.getScreenCTM();
  if (!ctm) return 1;
  const scale = Math.hypot(ctm.a, ctm.b);
  return scale === 0 ? 1 : 1 / scale;
}

function letterCenter(node: Element): { x: number; y: number } {
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function clientToSvg(svg: SVGSVGElement, x: number, y: number): { x: number; y: number } {
  const point = svg.createSVGPoint();
  point.x = x;
  point.y = y;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x, y };
  const mapped = point.matrixTransform(ctm.inverse());
  return { x: mapped.x, y: mapped.y };
}

function overlayOpacity(node: Element | null): (value: number) => void {
  if (!node) return idleOpacity;
  gsap.set(node, { opacity: 0 });
  const setOpacity = gsap.quickTo(node, 'opacity', {
    duration: MAGNET_COLOR_DURATION,
    ease: 'power2.out',
  });
  return (value: number) => {
    setOpacity(value);
  };
}

function syncOverlay(letter: Element, overlay: Element | null, dx = 0, dy = 0): void {
  if (!overlay) return;
  // Metal that is not showing still costs a phone its lighting, so take it out of the picture.
  const showing = Number(gsap.getProperty(overlay, 'opacity')) > 0.005;
  gsap.set(overlay, {
    visibility: showing ? 'visible' : 'hidden',
    x: Number(gsap.getProperty(letter, 'x')) + dx,
    y: Number(gsap.getProperty(letter, 'y')) + dy,
    rotation: gsap.getProperty(letter, 'rotation'),
    scaleX: gsap.getProperty(letter, 'scaleX'),
    scaleY: gsap.getProperty(letter, 'scaleY'),
    transformOrigin: '50% 50%',
    transformBox: 'fill-box',
  });
}

function applyGold(driver: LetterDriver, pull: number, immediate = false): void {
  const amount = magnetGoldAmount(pull);
  const pulled = amount > 0.02;
  if (pulled) driver.node.setAttribute('data-magnet', 'true');
  else driver.node.removeAttribute('data-magnet');

  if (immediate) {
    if (driver.gold) gsap.set(driver.gold, { opacity: amount });
    if (driver.extrude) gsap.set(driver.extrude, { opacity: amount });
    if (driver.sheen) gsap.set(driver.sheen, { opacity: amount * MAGNET_SHEEN_OPACITY });
  } else {
    driver.goldOpacity(amount);
    driver.extrudeOpacity(amount);
    driver.sheenOpacity(amount * MAGNET_SHEEN_OPACITY);
  }
  syncOverlay(driver.node, driver.extrude, MAGNET_EXTRUDE_X, MAGNET_EXTRUDE_Y);
  syncOverlay(driver.node, driver.gold);
  syncOverlay(driver.node, driver.sheen);
}

function applyRest(drivers: readonly LetterDriver[], immediate = false): void {
  for (const driver of drivers) {
    driver.x(MAGNET_REST.x);
    driver.y(MAGNET_REST.y);
    driver.rotation(MAGNET_REST.rotation);
    driver.scaleX(MAGNET_REST.scaleX);
    driver.scaleY(MAGNET_REST.scaleY);
    applyGold(driver, 0, immediate);
  }
}

function overlayFor(svg: SVGSVGElement, layerId: string, attr: string, letterId: string) {
  const layer = svg.querySelector(`#${layerId}`);
  return (
    layer?.querySelector(`[${attr}="${letterId}"]`) ?? svg.querySelector(`[${attr}="${letterId}"]`)
  );
}

/**
 * Letters lean and squash toward a nearby mouse or pen, and slide clear of a finger. Fusion pauses it. A finger
 * works anywhere on the stage, and counts as gone once it lifts. With `onArrived`, the letters
 * first come in one by one under the same lean and gold, and only then answer the real pointer.
 */
export function attachLetterMagnet(
  svg: SVGSVGElement,
  letters: readonly Element[],
  isBlocked: () => boolean,
  onArrived: () => void,
): LetterMagnet {
  const sheenGradient = svg.querySelector(`#${MAGNET_SHEEN_ID}`);
  const light = svg.querySelector(`#${MAGNET_LIGHT_ID}`);
  const stage = svg.closest('[data-stage]');

  // Measured at rest, as shares of the mark, before the letters move to their starting places.
  const markBox = svg.getBoundingClientRect();
  const homes = letters.map((node) => {
    const center = letterCenter(node);
    return {
      x: (center.x - markBox.left) / Math.max(1, markBox.width),
      y: (center.y - markBox.top) / Math.max(1, markBox.height),
      halfWidth: node.getBoundingClientRect().width / 2 / Math.max(1, markBox.width),
    };
  });
  gsap.set(letters, INTRO_START);

  const drivers: LetterDriver[] = letters.map((node) => {
    const letterId = node.getAttribute('data-letter') ?? '';
    const gold = overlayFor(svg, MAGNET_GOLD_LAYER_ID, 'data-gold-for', letterId);
    const extrude = overlayFor(svg, MAGNET_GOLD_LAYER_ID, 'data-extrude-for', letterId);
    const sheen = overlayFor(svg, MAGNET_SHEEN_LAYER_ID, 'data-sheen-for', letterId);
    return {
      node,
      gold,
      extrude,
      sheen,
      x: gsap.quickTo(node, 'x', { duration: 0.38, ease: 'power3.out' }),
      y: gsap.quickTo(node, 'y', { duration: 0.38, ease: 'power3.out' }),
      rotation: gsap.quickTo(node, 'rotation', { duration: 0.42, ease: 'power3.out' }),
      scaleX: gsap.quickTo(node, 'scaleX', { duration: 0.34, ease: 'power3.out' }),
      scaleY: gsap.quickTo(node, 'scaleY', { duration: 0.34, ease: 'power3.out' }),
      goldOpacity: overlayOpacity(gold),
      extrudeOpacity: overlayOpacity(extrude),
      sheenOpacity: overlayOpacity(sheen),
    };
  });

  let paused = false;
  let pointer: { x: number; y: number } | null = null;
  let radius = MAGNET_RADIUS_PX;
  let touching = false;
  /** The gold keeps following its letters until they are back at rest. */
  let followUntil = 0;
  let restCenters: { x: number; y: number }[] = [];
  const arrived = new Set<Element>();
  let intro: gsap.core.Timeline | null = null;

  const captureRestCenters = () => {
    restCenters = drivers.map((driver) => letterCenter(driver.node));
  };

  const paintSheen = (clientX: number, clientY: number) => {
    const mapped = clientToSvg(svg, clientX, clientY);
    if (sheenGradient) {
      const band = sheenBand(mapped.x);
      sheenGradient.setAttribute('x1', String(band.x1));
      sheenGradient.setAttribute('x2', String(band.x2));
    }
    if (light) {
      light.setAttribute('x', String(mapped.x));
      light.setAttribute('y', String(mapped.y));
    }
  };

  const paint = () => {
    if (paused || isBlocked()) return;
    if (!pointer) {
      applyRest(drivers);
      return;
    }

    const { x: pointerX, y: pointerY } = pointer;
    const unit = svgUnitsPerPixel(svg);
    const markWidth = touching ? svg.getBoundingClientRect().width : 0;
    drivers.forEach((driver, index) => {
      const center = restCenters[index] ?? letterCenter(driver.node);
      const dx = pointerX - center.x;
      const dy = pointerY - center.y;
      const half = (homes[index]?.halfWidth ?? 0) * markWidth;
      const pose = touching
        ? touchPose(dx, dy, radius, center.x - half, window.innerWidth - center.x - half)
        : magnetPose(dx, dy, radius);
      const pull = magnetPull(dx, dy, radius);
      if (!arrived.has(driver.node)) {
        if (magnetGoldAmount(pull) === 0) return;
        arrived.add(driver.node);
        gsap.to(driver.node, { opacity: 1, duration: 0.3, ease: 'power2.out' });
      }
      driver.x(pose.x * unit);
      driver.y(pose.y * unit);
      driver.rotation(pose.rotation);
      driver.scaleX(pose.scaleX);
      driver.scaleY(pose.scaleY);
      applyGold(driver, pull);
    });
    paintSheen(pointerX, pointerY);
  };

  /** Everything eases home and back to ivory. */
  const letGo = () => {
    pointer = null;
    followUntil = performance.now() + 1000;
    if (!paused && !isBlocked()) applyRest(drivers);
  };

  /** Hands the letters to the real pointer, from wherever the intro has got to. */
  const endIntro = () => {
    if (!intro) return;
    intro.kill();
    intro = null;
    radius = MAGNET_RADIUS_PX;
    for (const letter of letters) {
      if (arrived.has(letter)) continue;
      arrived.add(letter);
      gsap.set(letter, { opacity: 1 });
    }
    placeHomes();
    letGo();
    onArrived();
  };

  const placeHomes = () => {
    const box = svg.getBoundingClientRect();
    restCenters = homes.map((home) => ({
      x: box.left + home.x * box.width,
      y: box.top + home.y * box.height,
    }));
    return box;
  };

  const playIntro = () => {
    const spot = { x: 0 };
    intro = gsap.timeline();
    for (const { from, to, y, duration } of INTRO_PASSES) {
      intro.fromTo(
        spot,
        { x: from },
        {
          x: to,
          duration,
          ease: 'none',
          immediateRender: false,
          onUpdate() {
            const box = placeHomes();
            const scale = box.width / svg.viewBox.baseVal.width;
            radius = Math.min(MAGNET_RADIUS_PX, box.width * INTRO_REACH);
            pointer = { x: box.left + spot.x * scale, y: box.top + y * scale };
            paint();
          },
        },
      );
    }
    intro.call(letGo);
    intro.call(endIntro, undefined, `+=${String(INTRO_REST)}`);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (intro) return;
    // A second finger is a pinch, and a finger that was never put down on the stage is not ours.
    if (event.pointerType === 'touch' && (!event.isPrimary || !pointer)) return;
    if (event.pointerType !== 'touch' && touching) {
      touching = false;
      radius = MAGNET_RADIUS_PX;
    }
    pointer = { x: event.clientX, y: event.clientY };
    paint();
  };

  const onPointerDown = (event: PointerEvent) => {
    if (intro) return;
    const touch = event.pointerType === 'touch';
    if (touch && !event.isPrimary) return;
    touching = touch;
    radius = magnetRadius(touch, svg.getBoundingClientRect().width);
    if (!touch || !(event.target instanceof Node) || !stage?.contains(event.target)) return;
    pointer = { x: event.clientX, y: event.clientY };
    paint();
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!intro && event.pointerType === 'touch' && event.isPrimary) letGo();
  };

  const onLeave = () => {
    if (!intro) letGo();
  };

  const onResize = () => {
    if (intro) return;
    captureRestCenters();
    paint();
  };

  const followOverlays = () => {
    if (paused || isBlocked()) return;
    if (!pointer && performance.now() > followUntil) return;
    for (const driver of drivers) {
      syncOverlay(driver.node, driver.extrude, MAGNET_EXTRUDE_X, MAGNET_EXTRUDE_Y);
      syncOverlay(driver.node, driver.gold);
      syncOverlay(driver.node, driver.sheen);
    }
  };

  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', onResize);
  document.addEventListener('mouseleave', onLeave);
  gsap.ticker.add(followOverlays);
  playIntro();

  return {
    pause() {
      endIntro();
      gsap.killTweensOf(letters, 'opacity');
      paused = true;
      applyRest(drivers);
    },
    resume() {
      paused = false;
      captureRestCenters();
      paint();
    },
    destroy() {
      intro?.kill();
      intro = null;
      gsap.killTweensOf(letters, 'opacity');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mouseleave', onLeave);
      gsap.ticker.remove(followOverlays);
      for (const driver of drivers) {
        if (driver.gold) gsap.killTweensOf(driver.gold);
        if (driver.extrude) gsap.killTweensOf(driver.extrude);
        if (driver.sheen) gsap.killTweensOf(driver.sheen);
      }
      applyRest(drivers, true);
    },
  };
}
