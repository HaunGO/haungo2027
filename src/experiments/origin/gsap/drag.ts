import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { neighborPull as svgNeighborPull, LETTER_ORDER, type LetterId } from '../letterLayout';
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

export interface LetterDragOptions {
  /** Re-append the active letter so it paints above siblings (SVG only; breaks inline typography). */
  readonly paintStack?: Element;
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

    const applyNeighbors = () => {
      letters.forEach((peer, peerIndex) => {
        const peerId = order[peerIndex];
        if (!peerId || peerId === id) return;
        const pull = pullNeighbors(id, dragState, peerId);
        const drivers = neighborDrivers.get(peer);
        if (!drivers) return;
        drivers.x(pull.x);
        drivers.y(pull.y);
      });
    };

    const created = Draggable.create(node, {
      type: 'x,y',
      inertia: false,
      onPress() {
        if (options.paintStack) {
          options.paintStack.appendChild(node);
        }
        node.setAttribute('data-dragging', 'true');
      },
      onDrag(this: Draggable) {
        dragState.x = this.x;
        dragState.y = this.y;
        if (Math.hypot(dragState.x, dragState.y) < DRAG_COMMIT_PX) return;
        applyNeighbors();
      },
      onRelease(this: Draggable) {
        node.removeAttribute('data-dragging');
        const dragged = Math.hypot(this.x, this.y) >= DRAG_COMMIT_PX;
        const touched = dragged
          ? [node, ...letters.filter((_, peerIndex) => order[peerIndex] !== id)]
          : letters.filter((peer) => {
              const tx = gsap.getProperty(peer, 'x') as number;
              const ty = gsap.getProperty(peer, 'y') as number;
              return Math.hypot(tx, ty) >= 0.5;
            });

        if (touched.length === 0) return;

        if (!dragged) {
          gsap.set(touched, { x: 0, y: 0, rotation: 0 });
          return;
        }

        gsap.to(touched, {
          x: 0,
          y: 0,
          rotation: 0,
          duration: ORIGIN_DURATION.snapBack,
          ease: ORIGIN_EASE.elasticSettle,
        });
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
