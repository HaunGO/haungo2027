import gsap from 'gsap';
import { applySlide, type SlidePose } from './slide';

/** Seconds for the letters to catch the pointer when control begins. */
const HANDOFF_TAU = 0.16;
const CAUGHT = 0.002;

export interface LetterScrub {
  readonly timeline: gsap.core.Timeline;
  readonly setAmount: (amount: number) => void;
  readonly follow: (amount: number, onRest?: () => void) => void;
  readonly amount: () => number;
  readonly destroy: () => void;
}

/**
 * Timeline progress for a pointer position: 1 at the center of the screen, falling to 0
 * at the distance of the farthest edge, equally in every direction.
 */
export function progressFromPointer(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): number {
  if (width <= 0 || height <= 0) return 1;
  const distance = Math.hypot(clientX - width / 2, clientY - height / 2);
  const farthestEdge = Math.max(width, height) / 2;
  const normalizedDistance = Math.min(1, distance / farthestEdge);
  return 1 - normalizedDistance;
}

/** Ease part of the way from the current pose toward the pointer. */
export function approach(current: number, target: number, dt: number, tau = HANDOFF_TAU): number {
  if (dt <= 0) return current;
  const next = current + (target - current) * (1 - Math.exp(-dt / tau));
  return Math.abs(target - next) < CAUGHT ? target : next;
}

/**
 * Separate from the intro so the gather can later take an elastic ease.
 * Like the intro, progress 0 is the open pose and progress 1 is the overlapped wordmark.
 */
export function createLetterScrub(
  poses: readonly SlidePose[],
  svg: SVGSVGElement,
  openScale: number,
): LetterScrub {
  const state = { amount: 0 };
  let target = 0;
  let tracking = false;
  let chasing = false;
  let lastTime = 0;
  let onRest: (() => void) | undefined;

  const paint = () => {
    applySlide(poses, state.amount);
    gsap.set(svg, {
      scale: 1 - (1 - openScale) * state.amount,
      transformOrigin: '50% 50%',
    });
  };
  const timeline = gsap.timeline({ paused: true, onUpdate: paint });
  timeline.fromTo(
    state,
    { amount: 1 },
    { amount: 0, duration: 1, ease: 'none', immediateRender: false },
  );
  timeline.progress(1, true);

  const write = (amount: number) => {
    const next = Math.min(1, Math.max(0, amount));
    timeline.progress(1 - next);
    state.amount = next;
    paint();
  };

  const stopChase = () => {
    if (!chasing) return;
    chasing = false;
    gsap.ticker.remove(chase);
  };

  const chase = () => {
    const now = performance.now();
    const dt = lastTime === 0 ? 1 / 60 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    write(approach(state.amount, target, dt));
    if (Math.abs(state.amount - target) >= CAUGHT) return;
    write(target);
    stopChase();
    tracking = true;
    if (target <= 0) onRest?.();
  };

  return {
    timeline,
    setAmount(amount: number) {
      stopChase();
      tracking = false;
      target = Math.min(1, Math.max(0, amount));
      write(target);
    },
    follow(amount: number, rest) {
      target = Math.min(1, Math.max(0, amount));
      onRest = rest;
      if (tracking) {
        write(target);
        if (target <= 0) onRest?.();
        return;
      }
      if (state.amount === target) {
        tracking = true;
        if (target <= 0) onRest?.();
        return;
      }
      if (chasing) return;
      chasing = true;
      lastTime = 0;
      gsap.ticker.add(chase);
    },
    amount() {
      return state.amount;
    },
    destroy() {
      stopChase();
      timeline.kill();
    },
  };
}
