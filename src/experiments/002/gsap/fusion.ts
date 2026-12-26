import gsap from 'gsap';
import { MAGNET_GOLD_LAYER_ID, MAGNET_SHEEN_LAYER_ID } from '../magnet';
import { ORIGIN_DURATION } from './constants';

export type OriginMode = 'letters' | 'fusion';

export interface FusionControls {
  readonly mode: () => OriginMode;
  readonly setMode: (next: OriginMode) => void;
  readonly toggle: () => void;
  readonly reset: () => void;
  readonly destroy: () => void;
}

/**
 * Double-click / pinch / ctrl-wheel fusion with a mouse-driven warp.
 * Single clicks stay inert; this only reacts to explicit fusion gestures.
 */
export function attachOriginFusion(
  svg: SVGSVGElement,
  letters: Element[],
  reducedMotion: boolean,
  setDragEnabled: (enabled: boolean) => void,
): FusionControls {
  const fusion = svg.querySelector<SVGGElement>('#origin-fusion');
  const displacement = svg.querySelector('feDisplacementMap');
  const overlays = svg.querySelectorAll(`#${MAGNET_GOLD_LAYER_ID}, #${MAGNET_SHEEN_LAYER_ID}`);
  let mode: OriginMode = 'letters';

  const applyMode = (next: OriginMode) => {
    if (!fusion || next === mode) return;
    mode = next;
    svg.dataset.mode = next;
    if (next === 'fusion') {
      setDragEnabled(false);
      gsap.to(letters, { opacity: 0, duration: ORIGIN_DURATION.fusionFade, ease: 'power2.out' });
      gsap.to(overlays, { opacity: 0, duration: ORIGIN_DURATION.fusionFade, ease: 'power2.out' });
      gsap.set(fusion, { pointerEvents: 'auto' });
      gsap.to(fusion, { opacity: 1, duration: ORIGIN_DURATION.fusionFade, ease: 'power2.out' });
      return;
    }
    gsap.to(fusion, {
      opacity: 0,
      duration: ORIGIN_DURATION.fusionFade,
      ease: 'power2.out',
      onComplete: () => gsap.set(fusion, { pointerEvents: 'none' }),
    });
    gsap.to(letters, { opacity: 1, duration: ORIGIN_DURATION.fusionFade, ease: 'power2.out' });
    gsap.to(overlays, { opacity: 1, duration: ORIGIN_DURATION.fusionFade, ease: 'power2.out' });
    if (displacement) {
      gsap.to(displacement, { attr: { scale: 0 }, duration: 0.45, ease: 'power2.out' });
    }
    setDragEnabled(true);
  };

  const reset = () => {
    letters.forEach((node) => {
      gsap.set(node, { x: 0, y: 0, rotation: 0 });
    });
    if (displacement) gsap.set(displacement, { attr: { scale: 0 } });
    if (mode === 'fusion') applyMode('letters');
  };

  if (reducedMotion || !fusion) {
    svg.dataset.mode = 'letters';
    return {
      mode: () => mode,
      setMode: applyMode,
      toggle() {
        applyMode(mode === 'letters' ? 'fusion' : 'letters');
      },
      reset,
      destroy() {
        return undefined;
      },
    };
  }

  gsap.set(fusion, { opacity: 0, pointerEvents: 'none' });
  svg.dataset.mode = 'letters';

  const warpAt = (clientX: number, clientY: number, active: boolean) => {
    if (!displacement || mode !== 'fusion') return;
    const rect = svg.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width - 0.5;
    const ny = (clientY - rect.top) / rect.height - 0.5;
    const scale = active ? Math.min(42, 12 + Math.hypot(nx, ny) * 55) : 0;
    gsap.to(displacement, {
      attr: { scale },
      duration: active ? 0.22 : 0.55,
      ease: active ? 'power2.out' : 'power3.out',
    });
  };

  const onPointerDown = (event: PointerEvent) => {
    if (mode !== 'fusion') return;
    if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId);
    warpAt(event.clientX, event.clientY, true);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (mode !== 'fusion' || event.buttons === 0) return;
    warpAt(event.clientX, event.clientY, true);
  };
  const onPointerUp = (event: PointerEvent) => {
    warpAt(event.clientX, event.clientY, false);
  };

  const toggle = () => {
    applyMode(mode === 'letters' ? 'fusion' : 'letters');
  };

  let lastTap = 0;
  const onClick = (event: MouseEvent) => {
    if (event.detail >= 2) return;
    const now = event.timeStamp;
    if (now - lastTap < 320) toggle();
    lastTap = now;
  };
  const onDblClick = (event: MouseEvent) => {
    event.preventDefault();
    toggle();
  };

  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    applyMode(event.deltaY < 0 ? 'fusion' : 'letters');
  };

  let pinchStart: number | null = null;
  const onTouchMove = (event: TouchEvent) => {
    if (event.touches.length !== 2) return;
    const a = event.touches[0];
    const b = event.touches[1];
    if (!a || !b) return;
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (pinchStart === null) {
      pinchStart = distance;
      return;
    }
    const ratio = distance / pinchStart;
    if (ratio < 0.92) applyMode('fusion');
    if (ratio > 1.08) applyMode('letters');
    pinchStart = distance;
  };
  const onTouchEnd = () => {
    pinchStart = null;
  };

  fusion.addEventListener('pointerdown', onPointerDown);
  fusion.addEventListener('pointermove', onPointerMove);
  fusion.addEventListener('pointerup', onPointerUp);
  fusion.addEventListener('pointercancel', onPointerUp);
  svg.addEventListener('click', onClick);
  svg.addEventListener('dblclick', onDblClick);
  svg.addEventListener('wheel', onWheel, { passive: false });
  svg.addEventListener('touchmove', onTouchMove, { passive: true });
  svg.addEventListener('touchend', onTouchEnd);

  return {
    mode: () => mode,
    setMode: applyMode,
    toggle() {
      applyMode(mode === 'letters' ? 'fusion' : 'letters');
    },
    reset,
    destroy() {
      fusion.removeEventListener('pointerdown', onPointerDown);
      fusion.removeEventListener('pointermove', onPointerMove);
      fusion.removeEventListener('pointerup', onPointerUp);
      fusion.removeEventListener('pointercancel', onPointerUp);
      svg.removeEventListener('click', onClick);
      svg.removeEventListener('dblclick', onDblClick);
      svg.removeEventListener('wheel', onWheel);
      svg.removeEventListener('touchmove', onTouchMove);
      svg.removeEventListener('touchend', onTouchEnd);
    },
  };
}
