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

  letters.forEach((node, index) => {
    const id = order[index];
    if (!id) return;
    const dragState = { x: 0, y: 0 };

    const applyNeighbors = (followStrength: number) => {
      letters.forEach((peer, peerIndex) => {
        const peerId = order[peerIndex];
        if (!peerId || peerId === id) return;
        const pull = pullNeighbors(id, dragState, peerId);
        const drivers = neighborDrivers.get(peer);
        if (!drivers) return;
        drivers.x(pull.x * followStrength);
        drivers.y(pull.y * followStrength);
      });
    };

    const created = Draggable.create(node, {
      type: 'x,y',
      inertia: false,
      onPress() {
        killGlyphMotion(letters);
        node.setAttribute('data-dragging', 'true');
      },
      onDrag(this: Draggable) {
        dragState.x = this.x;
        dragState.y = this.y;
        const distance = Math.hypot(dragState.x, dragState.y);
        const followStrength = Math.min(1, distance / DRAG_COMMIT_PX);
        if (followStrength === 0) return;
        applyNeighbors(followStrength);
      },
      onRelease(this: Draggable) {
        node.removeAttribute('data-dragging');
        const dragged = Math.hypot(this.x, this.y) >= DRAG_COMMIT_PX;
        const displaced = displacedGlyphs(letters);

        if (displaced.length === 0) return;

        killGlyphMotion(letters);

        if (!dragged) {
          gsap.set(displaced, { x: 0, y: 0, rotation: 0 });
          return;
        }

        const ease = ORIGIN_EASE.elasticSettle;
        for (const peer of displaced) {
          const peerIndex = letters.indexOf(peer);
          const peerId = order[peerIndex];
          if (!peerId) continue;

          const influence =
            peerId === id ? 1 : neighborInfluence(id as LetterId, peerId as LetterId);
          const delay = peerId === id ? 0 : (1 - influence) * 0.06;
          const duration =
            ORIGIN_DURATION.snapBack * (peerId === id ? 1 : 0.82 + 0.18 * (1 - influence));

          gsap.to(peer, {
            x: 0,
            y: 0,
            rotation: 0,
            duration,
            delay,
            ease,
            overwrite: 'auto',
          });
        }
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
    kill() {
      for (const drag of instances) drag.kill();
    },
  };
}
