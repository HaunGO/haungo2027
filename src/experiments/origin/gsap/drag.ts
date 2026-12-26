import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import {
  neighborInfluence,
  neighborPull as svgNeighborPull,
  LETTER_ORDER,
  type LetterId,
} from '../letterLayout';
import { ORIGIN_DURATION, ORIGIN_EASE } from './constants';

export interface LetterDraggers {
  readonly instances: Draggable[];
  /** Pull one glyph and its neighbors. Used by the keyboard alternative. */
  readonly nudge: (index: number, offset: { x: number; y: number }) => void;
  /** Elastic return for an active keyboard nudge. */
  readonly releaseNudge: () => void;
  readonly kill: () => void;
}

type QuickAxis = (value: number) => void;

interface NeighborDrivers {
  readonly x: QuickAxis;
  readonly y: QuickAxis;
}

type NeighborPullFn = (
  dragged: string,
  offset: { x: number; y: number },
  letter: string,
) => { x: number; y: number };

/** Ignore micro-movement so a click does not trigger neighbor pull or snap. */
const DRAG_COMMIT_PX = 4;

/** Glyphs nearer rest than this skip the release elastic (avoids idle-letter wobble). */
const SNAP_REST_EPSILON_PX = 0.5;

function glyphOffset(node: Element): { x: number; y: number } {
  return {
    x: gsap.getProperty(node, 'x') as number,
    y: gsap.getProperty(node, 'y') as number,
  };
}

function displacedGlyphs(nodes: readonly Element[], epsilon = SNAP_REST_EPSILON_PX): Element[] {
  return nodes.filter((node) => {
    const { x, y } = glyphOffset(node);
    return Math.hypot(x, y) >= epsilon;
  });
}

function killGlyphMotion(nodes: readonly Element[]): void {
  gsap.killTweensOf(nodes, 'x,y,rotation');
}

export interface LetterDragOptions {
  readonly order?: readonly string[];
  readonly neighborPull?: NeighborPullFn;
  /** Distance from rest of the glyph leading the gesture, in user units. */
  readonly onSample?: (distance: number) => void;
  /** Glyphs are home, or a click reset them. Liquid effects should drop here. */
  readonly onRest?: () => void;
}

/** Draggable letters with neighbor pull and elastic snap on release. */
export function createLetterDraggers(
  letters: Element[],
  options: LetterDragOptions = {},
): LetterDraggers {
  const instances: Draggable[] = [];
  const neighborDrivers = new Map<Element, NeighborDrivers>();

  for (const peer of letters) {
    const followX = gsap.quickTo(peer, 'x', {
      duration: ORIGIN_DURATION.neighborFollow,
      ease: ORIGIN_EASE.dragFollow,
    });
    const followY = gsap.quickTo(peer, 'y', {
      duration: ORIGIN_DURATION.neighborFollow,
      ease: ORIGIN_EASE.dragFollow,
    });
    neighborDrivers.set(peer, {
      x: (value) => {
        followX(value);
      },
      y: (value) => {
        followY(value);
      },
    });
  }

  const order = options.order ?? LETTER_ORDER;
  const pullNeighbors: NeighborPullFn =
    options.neighborPull ??
    ((dragged, offset, letter) => svgNeighborPull(dragged as LetterId, offset, letter as LetterId));

  const applyNeighbors = (
    originId: string,
    offset: { x: number; y: number },
    followStrength: number,
  ) => {
    letters.forEach((peer, peerIndex) => {
      const peerId = order[peerIndex];
      if (!peerId || peerId === originId) return;
      const pull = pullNeighbors(originId, offset, peerId);
      const drivers = neighborDrivers.get(peer);
      if (!drivers) return;
      drivers.x(pull.x * followStrength);
      drivers.y(pull.y * followStrength);
    });
  };

  const settle = (originId: string) => {
    const displaced = displacedGlyphs(letters);
    if (displaced.length === 0) {
      options.onRest?.();
      return;
    }

    killGlyphMotion(letters);
    const ease = ORIGIN_EASE.elasticSettle;
    let returnsHome = false;

    for (const peer of displaced) {
      const peerIndex = letters.indexOf(peer);
      const peerId = order[peerIndex];
      if (!peerId) continue;

      const isOrigin = peerId === originId;
      if (isOrigin) returnsHome = true;
      const influence = isOrigin ? 1 : neighborInfluence(originId as LetterId, peerId as LetterId);
      const delay = isOrigin ? 0 : (1 - influence) * 0.06;
      const duration = ORIGIN_DURATION.snapBack * (isOrigin ? 1 : 0.82 + 0.18 * (1 - influence));

      gsap.to(peer, {
        x: 0,
        y: 0,
        rotation: 0,
        duration,
        delay,
        ease,
        overwrite: 'auto',
        onUpdate: isOrigin
          ? () => {
              const offset = glyphOffset(peer);
              options.onSample?.(Math.hypot(offset.x, offset.y));
            }
          : undefined,
        onComplete: isOrigin
          ? () => {
              options.onRest?.();
            }
          : undefined,
      });
    }

    if (!returnsHome) options.onRest?.();
  };

  let nudging = false;
  let nudgeTween: gsap.core.Tween | null = null;
  let nudgeIndex = -1;

  const releaseNudge = () => {
    if (!nudging) return;
    nudging = false;
    nudgeTween?.kill();
    nudgeTween = null;
    const id = order[nudgeIndex];
    const node = letters[nudgeIndex];
    node?.removeAttribute('data-dragging');
    if (!id) {
      options.onRest?.();
      return;
    }
    settle(id);
  };

  const nudge = (index: number, offset: { x: number; y: number }) => {
    const node = letters[index];
    const id = order[index];
    if (!node || !id) return;
    nudging = true;
    nudgeIndex = index;
    nudgeTween?.kill();
    killGlyphMotion(letters);
    node.setAttribute('data-dragging', 'true');
    const from = glyphOffset(node);
    const proxy = { x: from.x, y: from.y };
    nudgeTween = gsap.to(proxy, {
      x: offset.x,
      y: offset.y,
      duration: ORIGIN_DURATION.neighborFollow,
      ease: ORIGIN_EASE.dragFollow,
      onUpdate: () => {
        gsap.set(node, { x: proxy.x, y: proxy.y });
        applyNeighbors(id, proxy, 1);
        options.onSample?.(Math.hypot(proxy.x, proxy.y));
      },
    });
  };

  letters.forEach((node, index) => {
    const id = order[index];
    if (!id) return;
    const dragState = { x: 0, y: 0 };

    const created = Draggable.create(node, {
      type: 'x,y',
      inertia: false,
      onPress() {
        nudging = false;
        nudgeTween?.kill();
        nudgeTween = null;
        killGlyphMotion(letters);
        node.setAttribute('data-dragging', 'true');
      },
      onDrag(this: Draggable) {
        dragState.x = this.x;
        dragState.y = this.y;
        const distance = Math.hypot(dragState.x, dragState.y);
        const followStrength = Math.min(1, distance / DRAG_COMMIT_PX);
        if (followStrength === 0) return;
        applyNeighbors(id, dragState, followStrength);
        options.onSample?.(distance);
      },
      onRelease(this: Draggable) {
        node.removeAttribute('data-dragging');
        const dragged = Math.hypot(this.x, this.y) >= DRAG_COMMIT_PX;
        const displaced = displacedGlyphs(letters);

        if (!dragged) {
          if (displaced.length > 0) {
            killGlyphMotion(letters);
            gsap.set(displaced, { x: 0, y: 0, rotation: 0 });
          }
          options.onRest?.();
          return;
        }

        if (displaced.length === 0) {
          options.onRest?.();
          return;
        }

        settle(id);
      },
    })[0];

    if (created) {
      // Draggable.create returns instances typed loosely in @types/gsap.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- GSAP factory
      instances.push(created);
    }
  });

  return {
    instances,
    nudge,
    releaseNudge,
    kill() {
      nudging = false;
      nudgeTween?.kill();
      for (const drag of instances) drag.kill();
    },
  };
}
