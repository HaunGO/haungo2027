import { createFinger, createGoo, WORDMARK } from './goo';
import { createGooRenderer } from './gooRenderer';
import { createSplat, inkPoints } from './splat';

/** A finger's reach in CSS pixels, kept within sensible wordmark units on any screen. */
const REACH_PX = 50;
const REACH_UNITS = { min: 27, max: 36 };

/**
 * The first throw waits for this many smooth frames in a row, or this long at most, in seconds.
 * A phone saving power draws 30 frames a second, and that counts as smooth.
 */
const CALM = { frames: 6, frame: 0.04, limit: 1 };

export interface Engine {
  /** Take over a stage: draw on it and listen to its pointers. */
  readonly attach: (scene: HTMLElement, svg: SVGSVGElement) => void;
  readonly detach: () => void;
  readonly destroy: () => void;
}

/** Ties the wax to its canvas, the pointers and the clock. Null when WebGL 2 is unavailable. */
export function createEngine(svg: SVGSVGElement): Engine | null {
  const letters = [...svg.querySelectorAll('path')].map(
    (path) => new Path2D(path.getAttribute('d') ?? ''),
  );
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const goo = createGoo();
  const home = inkPoints(letters);
  const splat = createSplat(home);
  let thrown = false;
  let calm = 0;
  let waited = 0;
  let renderer = createGooRenderer(canvas, letters, home.length / 2);
  if (!renderer) return null;

  let frame = 0;
  let lastTime = 0;
  let release: (() => void) | null = null;

  const tick = (time: number) => {
    // The first frame after a sleep has no past to measure from.
    const seconds = lastTime === 0 ? 1 / 60 : (time - lastTime) / 1000;
    lastTime = time;
    const moving = goo.step(seconds);
    // A loading page drops frames, so draw nothing until it runs smoothly and then throw.
    const ready = calm >= CALM.frames || waited >= CALM.limit;
    if (!ready) {
      calm = seconds < CALM.frame ? calm + 1 : 0;
      waited += seconds;
    }
    thrown ||= ready;
    const splashing = !ready || splat.step(seconds, goo.fingers.values());
    // Until the splat has found its letters, the wax waits in place underneath.
    if (splat.settled() < 0.001) goo.pour();
    renderer?.draw(goo, splat);
    frame = moving || splashing ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame !== 0 || !renderer) return;
    lastTime = 0;
    frame = requestAnimationFrame(tick);
  };
  const sleep = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const attach = (scene: HTMLElement, mark: SVGSVGElement) => {
    let left = 0;
    let top = 0;
    let unit = 1;
    scene.append(canvas);
    scene.dataset.live = 'true';

    const measure = () => {
      const stage = scene.getBoundingClientRect();
      const box = mark.getBoundingClientRect();
      if (stage.width === 0 || box.width === 0) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      left = box.left;
      top = box.top;
      unit = box.width / WORDMARK.width;
      renderer?.resize({
        width: Math.round(stage.width * ratio),
        height: Math.round(stage.height * ratio),
        // Whole pixels, where the browser would also place the SVG.
        left: Math.round((box.left - stage.left) * ratio),
        top: Math.round((box.top - stage.top) * ratio),
        scale: unit * ratio,
      });
      renderer?.draw(goo, splat);
    };

    const touch = (event: PointerEvent) => {
      const x = (event.clientX - left) / unit;
      const y = (event.clientY - top) / unit;
      let finger = goo.fingers.get(event.pointerId);
      if (!finger?.touching) {
        // A pointer that comes back lands where it is, instead of sweeping across the mark.
        const radius = Math.min(REACH_UNITS.max, Math.max(REACH_UNITS.min, REACH_PX / unit));
        finger = createFinger(x, y, radius);
        goo.fingers.set(event.pointerId, finger);
      }
      finger.targetX = x;
      finger.targetY = y;
      wake();
      return finger;
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      touch(event).pressed = true;
      scene.setPointerCapture(event.pointerId);
    };
    const onUp = (event: PointerEvent) => {
      const finger = goo.fingers.get(event.pointerId);
      if (!finger) return;
      finger.pressed = false;
      if (event.pointerType === 'touch') finger.touching = false;
      wake();
    };
    const onLeave = (event: PointerEvent) => {
      const finger = goo.fingers.get(event.pointerId);
      if (!finger) return;
      finger.pressed = false;
      finger.touching = false;
      wake();
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      sleep();
      renderer = null;
      delete scene.dataset.live;
    };
    const onRestored = () => {
      renderer = createGooRenderer(canvas, letters, home.length / 2);
      if (!renderer) return;
      scene.dataset.live = 'true';
      measure();
      wake();
    };

    scene.addEventListener('pointerdown', onDown);
    scene.addEventListener('pointermove', touch);
    scene.addEventListener('pointerup', onUp);
    scene.addEventListener('pointercancel', onLeave);
    scene.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    const observer = new ResizeObserver(measure);
    observer.observe(scene);
    observer.observe(mark);

    const box = mark.getBoundingClientRect();
    const stageTop = scene.getBoundingClientRect().top - box.top;
    splat.start((stageTop * WORDMARK.width) / (box.width || 1), thrown ? goo.whereIs : undefined);
    measure();
    wake();

    release = () => {
      sleep();
      observer.disconnect();
      scene.removeEventListener('pointerdown', onDown);
      scene.removeEventListener('pointermove', touch);
      scene.removeEventListener('pointerup', onUp);
      scene.removeEventListener('pointercancel', onLeave);
      scene.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      for (const finger of goo.fingers.values()) finger.touching = finger.pressed = false;
      delete scene.dataset.live;
      canvas.remove();
    };
  };

  const detach = () => {
    release?.();
    release = null;
  };

  return {
    attach,
    detach,
    destroy() {
      detach();
      renderer?.destroy();
      renderer = null;
    },
  };
}
