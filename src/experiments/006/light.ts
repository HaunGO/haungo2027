import gsap from 'gsap';

export interface LightState {
  /** Position over the artwork: 0 to 1 from the left and from the bottom. */
  lightX: number;
  lightY: number;
  /** 0 is the untouched artwork, 1 is fully lit. */
  lightStrength: number;
}

export const LIGHT = {
  /** Seconds the light trails behind the pointer. */
  follow: 0.7,
  /** Seconds to go out once the pointer leaves. */
  fade: 0.9,
} as const;

export function initialLight(): LightState {
  return { lightX: 0.5, lightY: 0.5, lightStrength: 0 };
}

export function lightPosition(
  point: { clientX: number; clientY: number },
  box: { left: number; top: number; width: number; height: number },
): { lightX: number; lightY: number } {
  return {
    lightX: (point.clientX - box.left) / box.width,
    lightY: 1 - (point.clientY - box.top) / box.height,
  };
}

/** Lets a mouse, pen or finger carry a light across `area`. Returns its cleanup. */
export function followLight(
  area: HTMLElement,
  artwork: HTMLElement,
  state: LightState,
  onUpdate: () => void,
): () => void {
  let finger: number | null = null;

  const shine = (event: PointerEvent) => {
    const target = lightPosition(event, artwork.getBoundingClientRect());
    // A light that is out comes on where the pointer is, not where it was last seen.
    if (state.lightStrength === 0) Object.assign(state, target);
    gsap.to(state, {
      ...target,
      lightStrength: 1,
      duration: LIGHT.follow,
      ease: 'power3.out',
      overwrite: true,
      onUpdate,
    });
  };

  const goOut = () => {
    finger = null;
    if (state.lightStrength === 0) return;
    gsap.to(state, {
      lightStrength: 0,
      duration: LIGHT.fade,
      ease: 'sine.inOut',
      overwrite: true,
      onUpdate,
    });
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch' && event.pointerId !== finger) return;
    shine(event);
  };
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'touch') {
      if (!event.isPrimary) return;
      finger = event.pointerId;
    }
    shine(event);
  };
  const onUp = (event: PointerEvent) => {
    if (event.pointerId === finger) goOut();
  };
  const onLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'touch' || event.pointerId === finger) goOut();
  };

  area.addEventListener('pointermove', onMove);
  area.addEventListener('pointerdown', onDown);
  area.addEventListener('pointerup', onUp);
  area.addEventListener('pointercancel', onUp);
  area.addEventListener('pointerleave', onLeave);

  return () => {
    gsap.killTweensOf(state);
    area.removeEventListener('pointermove', onMove);
    area.removeEventListener('pointerdown', onDown);
    area.removeEventListener('pointerup', onUp);
    area.removeEventListener('pointercancel', onUp);
    area.removeEventListener('pointerleave', onLeave);
  };
}
