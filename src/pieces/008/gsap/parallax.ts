import gsap from 'gsap';

interface Feel {
  /** Drift at the edge of the scene, as a share of the insignia width. */
  readonly drift: number;
  /** Degrees of spin at the left and right edges. */
  readonly spin: number;
  readonly stiffness: number;
  /** Below 1 the layer overshoots and wobbles before it settles. */
  readonly damping: number;
}

/**
 * How each depth moves. Nearer layers travel farther and wobble longer.
 * Split shapes share one depth, so their front and back halves never separate.
 */
export const DEPTHS = {
  sky: { drift: -0.07, spin: -1.5, stiffness: 70, damping: 0.6 },
  disc: { drift: 0.012, spin: 0, stiffness: 240, damping: 0.5 },
  stars: { drift: 0.026, spin: 3, stiffness: 190, damping: 0.45 },
  words: { drift: 0.038, spin: 1.5, stiffness: 170, damping: 0.36 },
  tongue: { drift: 0.072, spin: -5, stiffness: 125, damping: 0.3 },
  ring: { drift: 0.115, spin: 15, stiffness: 90, damping: 0.24 },
} as const satisfies Record<string, Feel>;

export type Depth = keyof typeof DEPTHS;

const POP = 24;
const SHOVE = 9;
const TWIST = 9;
const STEP = 1 / 240;

export interface Spring {
  value: number;
  velocity: number;
  target: number;
}

/** Advances a damped spring by one small step. */
export function stepSpring(spring: Spring, stiffness: number, damping: number, dt: number): void {
  const drag = 2 * damping * Math.sqrt(stiffness);
  const pull = (spring.target - spring.value) * stiffness - spring.velocity * drag;
  spring.velocity += pull * dt;
  spring.value += spring.velocity * dt;
}

/** Pointer position from -1 to 1 along one axis, with 0 at the center. */
export function fromCenter(position: number, start: number, size: number): number {
  if (size <= 0) return 0;
  return Math.min(1, Math.max(-1, ((position - start) / size) * 2 - 1));
}

export interface Parallax {
  move: (clientX: number, clientY: number) => void;
  /** Pops the layers apart, away from the point that was pressed. */
  poke: (clientX: number, clientY: number) => void;
  rest: () => void;
  stop: () => void;
}

const spring = (): Spring => ({ value: 0, velocity: 0, target: 0 });

/** Springs every `data-depth` layer after the pointer, on GSAP's ticker, until it settles. */
export function createParallax(scene: HTMLElement, insignia: HTMLElement): Parallax {
  const groups = (Object.keys(DEPTHS) as Depth[]).map((depth) => {
    const nodes = Array.from(scene.querySelectorAll(`[data-depth="${depth}"]`));
    return {
      feel: DEPTHS[depth],
      x: spring(),
      y: spring(),
      spin: spring(),
      pop: spring(),
      apply: (x: number, y: number, rotation: number, scale: number) => {
        if (nodes.length) gsap.set(nodes, { x, y, rotation, scale });
      },
    };
  });
  let running = false;

  const tick = (_time: number, deltaMs: number) => {
    const steps = Math.max(1, Math.round(Math.min(deltaMs / 1000, 0.05) / STEP));
    const width = insignia.clientWidth;
    let awake = false;
    for (const { feel, x, y, spin, pop, apply } of groups) {
      for (const s of [x, y, spin, pop]) {
        for (let i = 0; i < steps; i += 1) stepSpring(s, feel.stiffness, feel.damping, STEP);
        if (Math.abs(s.velocity) < 0.0005 && Math.abs(s.target - s.value) < 0.0001) {
          s.value = s.target;
          s.velocity = 0;
        } else {
          awake = true;
        }
      }
      apply(x.value * width, y.value * width, spin.value * 57.3, Math.max(0.5, 1 + pop.value));
    }
    if (!awake) stop();
  };
  const wake = () => {
    if (running) return;
    running = true;
    gsap.ticker.add(tick);
  };
  const stop = () => {
    running = false;
    gsap.ticker.remove(tick);
  };
  const aim = (nx: number, ny: number) => {
    for (const { feel, x, y, spin } of groups) {
      x.target = nx * feel.drift;
      y.target = ny * feel.drift;
      spin.target = (nx * feel.spin) / 57.3;
    }
    wake();
  };
  const locate = (clientX: number, clientY: number) => {
    const box = scene.getBoundingClientRect();
    return {
      nx: fromCenter(clientX, box.left, box.width),
      ny: fromCenter(clientY, box.top, box.height),
    };
  };

  return {
    move: (clientX, clientY) => {
      const { nx, ny } = locate(clientX, clientY);
      aim(nx, ny);
    },
    poke: (clientX, clientY) => {
      const { nx, ny } = locate(clientX, clientY);
      const side = nx < 0 ? -1 : 1;
      for (const { feel, x, y, spin, pop } of groups) {
        pop.velocity += feel.drift * POP;
        x.velocity -= nx * feel.drift * SHOVE;
        y.velocity -= ny * feel.drift * SHOVE;
        spin.velocity += (side * feel.spin * TWIST) / 57.3;
      }
      wake();
    },
    rest: () => {
      aim(0, 0);
    },
    stop,
  };
}
