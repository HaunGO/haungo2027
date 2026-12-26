import gsap from 'gsap';
import {
  MAGNET_COLOR_DURATION,
  MAGNET_EXTRUDE_X,
  MAGNET_EXTRUDE_Y,
  MAGNET_GOLD_LAYER_ID,
  MAGNET_LIGHT_ID,
  MAGNET_RELEASE_HOLD_MS,
  MAGNET_REST,
  MAGNET_SHEEN_ID,
  MAGNET_SHEEN_LAYER_ID,
  MAGNET_SHEEN_OPACITY,
  magnetGoldAmount,
  magnetPose,
  magnetPull,
  sheenBand,
} from '../magnet';

export interface LetterMagnet {
  readonly pause: () => void;
  readonly resume: () => void;
  readonly destroy: () => void;
}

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
  gsap.set(overlay, {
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

/** Letters lean and squash toward a nearby mouse or pen. Drag and fusion pause it. */
export function attachLetterMagnet(
  svg: SVGSVGElement,
  letters: readonly Element[],
  isBlocked: () => boolean,
): LetterMagnet {
  const sheenGradient = svg.querySelector(`#${MAGNET_SHEEN_ID}`);
  const light = svg.querySelector(`#${MAGNET_LIGHT_ID}`);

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
  let held: Element | null = null;
  let releaseTimer = 0;
  let fadeTimer = 0;
  let pointer: { x: number; y: number } | null = null;
  let restCenters = drivers.map((driver) => letterCenter(driver.node));

  const clearHoldTimers = () => {
    window.clearTimeout(releaseTimer);
    window.clearTimeout(fadeTimer);
    releaseTimer = 0;
    fadeTimer = 0;
  };

  const driverFor = (node: Element) => drivers.find((driver) => driver.node === node);

  const letterFromEvent = (event: PointerEvent): Element | null => {
    if (!(event.target instanceof Element)) return null;
    const closest = event.target.closest('.origin-letter');
    return closest && letters.includes(closest) ? closest : null;
  };

  const paintHeldGold = () => {
    if (!held) return;
    for (const driver of drivers) {
      driver.rotation(MAGNET_REST.rotation);
      driver.scaleX(MAGNET_REST.scaleX);
      driver.scaleY(MAGNET_REST.scaleY);
      applyGold(driver, driver.node === held ? 1 : 0);
    }
    if (pointer) paintSheen(pointer.x, pointer.y);
  };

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
    drivers.forEach((driver, index) => {
      const center = restCenters[index] ?? letterCenter(driver.node);
      const dx = pointerX - center.x;
      const dy = pointerY - center.y;
      const pose = magnetPose(dx, dy);
      const pull = magnetPull(dx, dy);
      driver.x(pose.x * unit);
      driver.y(pose.y * unit);
      driver.rotation(pose.rotation);
      driver.scaleX(pose.scaleX);
      driver.scaleY(pose.scaleY);
      applyGold(driver, pull);
    });
    paintSheen(pointerX, pointerY);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    if (held) {
      paintSheen(pointer.x, pointer.y);
      return;
    }
    paint();
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const letter = letterFromEvent(event);
    if (!letter) return;
    clearHoldTimers();
    paused = true;
    held = letter;
    pointer = { x: event.clientX, y: event.clientY };
    paintHeldGold();
  };

  const onPointerUp = () => {
    if (!held) {
      window.setTimeout(() => {
        if (isBlocked()) return;
        paused = false;
        captureRestCenters();
        paint();
      }, MAGNET_RELEASE_HOLD_MS);
      return;
    }

    const released = held;
    clearHoldTimers();
    releaseTimer = window.setTimeout(() => {
      const driver = driverFor(released);
      if (driver) applyGold(driver, 0);
      held = null;
      fadeTimer = window.setTimeout(() => {
        if (isBlocked()) return;
        paused = false;
        captureRestCenters();
      }, MAGNET_COLOR_DURATION * 1000);
    }, MAGNET_RELEASE_HOLD_MS);
  };

  const onPointerLeave = () => {
    pointer = null;
    if (held) return;
    if (!paused && !isBlocked()) applyRest(drivers);
  };

  const onResize = () => {
    captureRestCenters();
    paint();
  };

  const followOverlays = () => {
    if (held) {
      for (const driver of drivers) {
        syncOverlay(driver.node, driver.extrude, MAGNET_EXTRUDE_X, MAGNET_EXTRUDE_Y);
        syncOverlay(driver.node, driver.gold);
        syncOverlay(driver.node, driver.sheen);
      }
      return;
    }
    if (paused || isBlocked() || !pointer) return;
    for (const driver of drivers) {
      syncOverlay(driver.node, driver.extrude, MAGNET_EXTRUDE_X, MAGNET_EXTRUDE_Y);
      syncOverlay(driver.node, driver.gold);
      syncOverlay(driver.node, driver.sheen);
    }
  };

  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('resize', onResize);
  document.addEventListener('mouseleave', onPointerLeave);
  gsap.ticker.add(followOverlays);

  return {
    pause() {
      paused = true;
      held = null;
      clearHoldTimers();
      applyRest(drivers);
    },
    resume() {
      paused = false;
      held = null;
      clearHoldTimers();
      captureRestCenters();
      paint();
    },
    destroy() {
      clearHoldTimers();
      held = null;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mouseleave', onPointerLeave);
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
