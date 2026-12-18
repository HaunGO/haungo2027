import gsap from 'gsap';

/**
 * Diameter of the pointer's hit, in CSS pixels.
 * Letters inside this disc are the ones that melt.
 */
export const GOO_HIT_PX = 100;

/**
 * Blur in lockup units. The rim of the hit is only a little gooey;
 * ink under the pointer eases up to the heavy melt.
 * Same idea as the classic goo filter: stdDeviation is how far the edges reach.
 */
export const GOO_DEVIATION = { min: 2.5, max: 12 } as const;

/**
 * Alpha contrast that keeps a hard cream edge.
 * Steep enough that a wide blur still bridges neighbors instead of turning gray.
 */
export const GOO_ALPHA = { slope: 32, intercept: -8 } as const;

/**
 * How the melt rises when the pointer moves onto another letter.
 * Smooth-damped so a new target starts from the current speed instead of kicking.
 */
const RISE = 0.95;

/**
 * One return home. Slow at both ends so the blob does not collapse and then pop.
 * It is not restarted while the pointer is still away.
 */
const RELEASE_DURATION = 2.6;

/** Letters join at the hit radius and leave a little farther out, so the edge does not flicker. */
const RELEASE_PX = GOO_HIT_PX / 2 + 28;

export interface RectLike {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Distance from a point to a rectangle, in the same units. Zero when the point is inside. */
export function distanceToRect(x: number, y: number, rect: RectLike): number {
  const dx = x < rect.left ? rect.left - x : x > rect.right ? x - rect.right : 0;
  const dy = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0;
  return Math.hypot(dx, dy);
}

/** True when ink is inside the pointer's hit disc. */
export function letterInBrush(distancePx: number, hitPx = GOO_HIT_PX): boolean {
  return distancePx <= hitPx / 2;
}

function smoothstep(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/** Critically damped follow. A jumped target does not kick the current speed. */
export function smoothDamp(
  current: number,
  target: number,
  velocity: number,
  smoothTime: number,
  dt: number,
): { value: number; velocity: number } {
  const omega = 2 / Math.max(0.0001, smoothTime);
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity + omega * change) * dt;
  const nextVelocity = (velocity - omega * temp) * exp;
  const next = target + (change + temp) * exp;
  if ((current < target && next > target) || (current > target && next < target)) {
    return { value: target, velocity: 0 };
  }
  return { value: next, velocity: nextVelocity };
}

/**
 * Blur for a letter this far from the pointer.
 * Outside the hit it is off. On the rim it is only a little gooey. On the ink it is very gooey.
 */
export function gooDeviationForDistance(distancePx: number, hitPx = GOO_HIT_PX): number {
  if (!letterInBrush(distancePx, hitPx)) return 0;
  const t = 1 - distancePx / (hitPx / 2);
  return GOO_DEVIATION.min + (GOO_DEVIATION.max - GOO_DEVIATION.min) * smoothstep(t);
}

export interface GooControls {
  /** Move the hit with the pointer. Letters inside it melt and merge. */
  readonly move: (clientX: number, clientY: number) => void;
  /** Put every letter home and drop the filter. */
  readonly rest: () => void;
  readonly destroy: () => void;
}

interface Home {
  readonly parent: SVGGElement;
  readonly index: number;
}

/**
 * The hit gathers the real letter paths into one goo filter.
 * No mask: their edges are what blur and fuse. Letters outside stay vectors.
 */
export function attachOriginGoo(svg: SVGSVGElement): GooControls | null {
  const blur = svg.querySelector<SVGFEGaussianBlurElement>('#origin-goo feGaussianBlur');
  const matrix = svg.querySelector<SVGFEColorMatrixElement>('#origin-goo feColorMatrix');
  const lockup = svg.querySelector<SVGGElement>('#origin-lockup');
  if (!blur || !matrix || !lockup) return null;

  matrix.setAttribute(
    'values',
    `0 0 0 0 0.914  0 0 0 0 0.898  0 0 0 0 0.867  0 0 0 ${GOO_ALPHA.slope} ${GOO_ALPHA.intercept}`,
  );

  const sourceFilter = blur.parentElement;
  if (!(sourceFilter instanceof SVGFilterElement)) return null;
  const enterFilter = sourceFilter.cloneNode(true);
  if (!(enterFilter instanceof SVGFilterElement)) return null;
  enterFilter.id = 'origin-goo-enter';
  const enterBlur = enterFilter.querySelector('feGaussianBlur');
  if (!(enterBlur instanceof SVGFEGaussianBlurElement)) return null;
  sourceFilter.after(enterFilter);

  const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  group.id = 'origin-goo-live';
  lockup.insertAdjacentElement('afterend', group);
  const enterGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  enterGroup.id = 'origin-goo-enter-live';
  group.after(enterGroup);

  const letters = [...svg.querySelectorAll<SVGPathElement>('#origin-lockup .origin-letter')];
  const homes = new Map<SVGPathElement, Home>();
  interface Ink {
    readonly letter: SVGPathElement;
    readonly cx: number;
    readonly cy: number;
    readonly halfW: number;
    readonly halfH: number;
  }
  const ink: Ink[] = [];
  for (const letter of letters) {
    const parent = letter.parentElement;
    if (!(parent instanceof SVGGElement)) continue;
    homes.set(letter, { parent, index: [...parent.children].indexOf(letter) });
    const box = letter.getBBox();
    ink.push({
      letter,
      cx: box.x + box.width / 2,
      cy: box.y + box.height / 2,
      halfW: box.width / 2,
      halfH: box.height / 2,
    });
  }

  const pointer = new DOMPoint();
  const distancePx = new Map<SVGPathElement, number>();
  const hits: Ink[] = [];
  let view = { left: 0, top: 0, right: 0, bottom: 0 };
  const measureView = () => {
    const rect = svg.getBoundingClientRect();
    view = {
      left: rect.left - RELEASE_PX,
      top: rect.top - RELEASE_PX,
      right: rect.right + RELEASE_PX,
      bottom: rect.bottom + RELEASE_PX,
    };
  };
  measureView();
  const viewObserver = new ResizeObserver(measureView);
  viewObserver.observe(svg);

  const gathered = new Set<SVGPathElement>();
  const entering = new Set<SVGPathElement>();
  const proxy = { stdDeviation: 0 };
  const enterProxy = { stdDeviation: 0 };
  let blurVelocity = 0;
  let enterVelocity = 0;
  let targetDeviation = 0;
  let holding = false;
  let releasing = false;
  let releaseTween: gsap.core.Animation | null = null;

  interface Motion {
    x: number;
    y: number;
    scale: number;
    vx: number;
    vy: number;
    vs: number;
    tx: number;
    ty: number;
    ts: number;
  }
  const follow = new Map<SVGPathElement, Motion>();

  let writtenBlur = '';
  let writtenEnter = '';
  let filtered = false;
  let enterFiltered = false;
  const writeBlur = () => {
    const next = proxy.stdDeviation.toFixed(2);
    if (next === writtenBlur) return;
    writtenBlur = next;
    blur.setAttribute('stdDeviation', next);
  };
  const writeEnterBlur = () => {
    const next = enterProxy.stdDeviation.toFixed(2);
    if (next === writtenEnter) return;
    writtenEnter = next;
    enterBlur.setAttribute('stdDeviation', next);
  };
  const showFilter = () => {
    if (filtered) return;
    filtered = true;
    group.setAttribute('filter', 'url(#origin-goo)');
  };
  const hideFilter = () => {
    if (!filtered) return;
    filtered = false;
    group.removeAttribute('filter');
  };
  const showEnterFilter = () => {
    if (enterFiltered) return;
    enterFiltered = true;
    enterGroup.setAttribute('filter', 'url(#origin-goo-enter)');
  };
  const hideEnterFilter = () => {
    if (!enterFiltered) return;
    enterFiltered = false;
    enterGroup.removeAttribute('filter');
  };
  const promote = (letter: SVGPathElement) => {
    entering.delete(letter);
    group.append(letter);
    showFilter();
    if (entering.size === 0) hideEnterFilter();
  };

  const restore = (letter: SVGPathElement) => {
    const home = homes.get(letter);
    if (!home) return;
    let before: Element | null = null;
    for (const child of home.parent.children) {
      const place = homes.get(child as SVGPathElement);
      if (place && place.index > home.index) {
        before = child;
        break;
      }
    }
    home.parent.insertBefore(letter, before);
  };

  const motionOf = (letter: SVGPathElement): Motion => {
    const existing = follow.get(letter);
    if (existing) return existing;
    const created: Motion = { x: 0, y: 0, scale: 1, vx: 0, vy: 0, vs: 0, tx: 0, ty: 0, ts: 1 };
    follow.set(letter, created);
    return created;
  };

  const readMotion = (letter: SVGPathElement) => {
    const motion = motionOf(letter);
    motion.x = Number(gsap.getProperty(letter, 'x')) || 0;
    motion.y = Number(gsap.getProperty(letter, 'y')) || 0;
    motion.scale = Number(gsap.getProperty(letter, 'scale')) || 1;
  };

  const finishRelease = () => {
    if (holding || !releasing) return;
    releasing = false;
    releaseTween = null;
    for (const letter of gathered) {
      restore(letter);
      follow.delete(letter);
    }
    gathered.clear();
    entering.clear();
    gsap.set(letters, { x: 0, y: 0, scale: 1 });
    hideFilter();
    hideEnterFilter();
    proxy.stdDeviation = 0;
    enterProxy.stdDeviation = 0;
    blurVelocity = 0;
    enterVelocity = 0;
    writeBlur();
    writeEnterBlur();
  };

  const tick = (_time: number, deltaMs: number) => {
    if (releasing) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    const risen = smoothDamp(proxy.stdDeviation, targetDeviation, blurVelocity, RISE, dt);
    proxy.stdDeviation = risen.value;
    blurVelocity = risen.velocity;
    writeBlur();

    if (entering.size > 0) {
      const catching = smoothDamp(
        enterProxy.stdDeviation,
        targetDeviation,
        enterVelocity,
        RISE,
        dt,
      );
      enterProxy.stdDeviation = catching.value;
      enterVelocity = catching.velocity;
      writeEnterBlur();
      if (proxy.stdDeviation - enterProxy.stdDeviation < 1.2) {
        for (const letter of [...entering]) promote(letter);
      }
    }

    let settled =
      entering.size === 0 &&
      Math.abs(proxy.stdDeviation - targetDeviation) < 0.02 &&
      Math.abs(blurVelocity) < 0.02;
    for (const letter of gathered) {
      const motion = motionOf(letter);
      const x = smoothDamp(motion.x, motion.tx, motion.vx, RISE, dt);
      const y = smoothDamp(motion.y, motion.ty, motion.vy, RISE, dt);
      const scale = smoothDamp(motion.scale, motion.ts, motion.vs, RISE, dt);
      const moved =
        Math.abs(x.value - motion.x) > 0.01 ||
        Math.abs(y.value - motion.y) > 0.01 ||
        Math.abs(scale.value - motion.scale) > 0.001;
      motion.x = x.value;
      motion.y = y.value;
      motion.scale = scale.value;
      motion.vx = x.velocity;
      motion.vy = y.velocity;
      motion.vs = scale.velocity;
      if (moved) gsap.set(letter, { x: motion.x, y: motion.y, scale: motion.scale });
      if (
        Math.abs(motion.x - motion.tx) > 0.02 ||
        Math.abs(motion.y - motion.ty) > 0.02 ||
        Math.abs(motion.scale - motion.ts) > 0.002
      ) {
        settled = false;
      }
    }
    if (settled) {
      blurVelocity = 0;
      enterVelocity = 0;
      stopTicker();
    }
  };

  let ticking = false;
  const ensureTicker = () => {
    if (ticking) return;
    ticking = true;
    gsap.ticker.add(tick);
  };
  const stopTicker = () => {
    if (!ticking) return;
    ticking = false;
    gsap.ticker.remove(tick);
  };

  const beginRelease = () => {
    if (releasing || gathered.size === 0) return;
    releasing = true;
    stopTicker();
    const melting = [...gathered];
    blurVelocity = 0;
    enterVelocity = 0;
    releaseTween = gsap
      .timeline({ onComplete: finishRelease })
      .to(
        proxy,
        {
          stdDeviation: 0,
          duration: RELEASE_DURATION,
          ease: 'sine.inOut',
          onUpdate: writeBlur,
        },
        0,
      )
      .to(
        enterProxy,
        {
          stdDeviation: 0,
          duration: RELEASE_DURATION,
          ease: 'sine.inOut',
          onUpdate: writeEnterBlur,
        },
        0,
      )
      .to(
        melting,
        {
          x: 0,
          y: 0,
          scale: 1,
          duration: RELEASE_DURATION,
          ease: 'sine.inOut',
        },
        0,
      );
  };

  const cancelRelease = () => {
    if (!releasing) return;
    releasing = false;
    releaseTween?.kill();
    releaseTween = null;
    gsap.killTweensOf([proxy, enterProxy]);
    gsap.killTweensOf([...gathered]);
    blurVelocity = 0;
    enterVelocity = 0;
    for (const letter of gathered) {
      readMotion(letter);
      const motion = motionOf(letter);
      motion.vx = 0;
      motion.vy = 0;
      motion.vs = 0;
    }
    ensureTicker();
  };

  const leanIn = (box: Ink, local: DOMPoint, distance: number) => {
    const dx = local.x - box.cx;
    const dy = local.y - box.cy;
    const dist = Math.hypot(dx, dy) || 1;
    const amount = gooDeviationForDistance(distance);
    const span = GOO_DEVIATION.max - GOO_DEVIATION.min;
    const mix = Math.max(0, span === 0 ? 1 : (amount - GOO_DEVIATION.min) / span);
    const reach = 2 + 6 * mix;
    const motion = motionOf(box.letter);
    motion.tx = (dx / dist) * Math.min(reach, dist);
    motion.ty = (dy / dist) * Math.min(reach, dist);
    motion.ts = 1.015 + 0.07 * mix;
  };

  const releaseAll = () => {
    holding = false;
    releasing = false;
    targetDeviation = 0;
    releaseTween?.kill();
    releaseTween = null;
    stopTicker();
    for (const letter of gathered) restore(letter);
    gathered.clear();
    entering.clear();
    follow.clear();
    gsap.killTweensOf(letters);
    gsap.killTweensOf([proxy, enterProxy]);
    gsap.set(letters, { x: 0, y: 0, scale: 1 });
    proxy.stdDeviation = 0;
    enterProxy.stdDeviation = 0;
    blurVelocity = 0;
    enterVelocity = 0;
    writeBlur();
    writeEnterBlur();
    hideFilter();
    hideEnterFilter();
  };

  return {
    move(clientX, clientY) {
      const outside =
        clientX < view.left || clientX > view.right || clientY < view.top || clientY > view.bottom;
      if (outside && gathered.size === 0) return;
      if (outside) {
        holding = false;
        targetDeviation = 0;
        beginRelease();
        return;
      }

      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const det = ctm.a * ctm.d - ctm.c * ctm.b || 1;
      const dx = clientX - ctm.e;
      const dy = clientY - ctm.f;
      pointer.x = (ctm.d * dx - ctm.c * dy) / det;
      pointer.y = (-ctm.b * dx + ctm.a * dy) / det;
      const pxPerUnit = Math.hypot(ctm.a, ctm.b) || 1;

      if (releasing) {
        for (const letter of gathered) readMotion(letter);
      }

      hits.length = 0;
      for (const box of ink) {
        const motion = follow.get(box.letter);
        const scale = motion?.scale ?? 1;
        const distance =
          distanceToRect(pointer.x, pointer.y, {
            left: box.cx + (motion?.x ?? 0) - box.halfW * scale,
            top: box.cy + (motion?.y ?? 0) - box.halfH * scale,
            right: box.cx + (motion?.x ?? 0) + box.halfW * scale,
            bottom: box.cy + (motion?.y ?? 0) + box.halfH * scale,
          }) * pxPerUnit;
        distancePx.set(box.letter, distance);
        const limit = gathered.has(box.letter) ? RELEASE_PX : GOO_HIT_PX / 2;
        if (distance <= limit) hits.push(box);
      }

      if (hits.length === 0) {
        holding = false;
        targetDeviation = 0;
        beginRelease();
        return;
      }

      if (releasing) cancelRelease();
      holding = true;
      ensureTicker();

      for (const letter of gathered) {
        if (hits.some((box) => box.letter === letter)) continue;
        const motion = motionOf(letter);
        motion.tx = 0;
        motion.ty = 0;
        motion.ts = 1;
      }

      let closest = Number.POSITIVE_INFINITY;
      for (const box of hits) {
        const distance = distancePx.get(box.letter) ?? 0;
        closest = Math.min(closest, distance);
        if (!gathered.has(box.letter)) {
          gathered.add(box.letter);
          const alreadyMelted = proxy.stdDeviation > GOO_DEVIATION.min + 0.8;
          if (alreadyMelted) {
            if (entering.size === 0) {
              enterProxy.stdDeviation = GOO_DEVIATION.min;
              enterVelocity = 0;
              writeEnterBlur();
            }
            entering.add(box.letter);
            enterGroup.append(box.letter);
            showEnterFilter();
          } else {
            group.append(box.letter);
            showFilter();
          }
        }
        leanIn(box, pointer, distance);
      }

      const radius = GOO_HIT_PX / 2;
      if (closest <= radius) {
        targetDeviation = gooDeviationForDistance(closest);
      } else {
        const tail = 1 - (closest - radius) / (RELEASE_PX - radius);
        targetDeviation = GOO_DEVIATION.min * smoothstep(tail);
      }
      if (targetDeviation > 0) showFilter();
    },
    rest: releaseAll,
    destroy() {
      viewObserver.disconnect();
      releaseAll();
      group.remove();
      enterGroup.remove();
      enterFilter.remove();
    },
  };
}
