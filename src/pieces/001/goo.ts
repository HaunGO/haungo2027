/**
 * The wax. A grid of points covers the wordmark; each one remembers where it belongs and carries
 * the ink around it. Fingers warm it and drag it, gravity pulls on whatever is warm, and a weak,
 * heavily damped spring takes it home. Every input is a force on that one state, so any motion
 * can be interrupted and carries on from the position and speed it already has.
 *
 * Lengths are wordmark units (the 435×183 viewBox), times are seconds.
 */
export const WORDMARK = { width: 435, height: 183 } as const;
/** Where the second line of the wordmark, .net, begins. */
const NET_TOP = 98;
export const MARGIN = 16;
export const CELL = 3.4;
export const COLUMNS = Math.ceil((WORDMARK.width + MARGIN * 2) / CELL) + 1;
export const ROWS = Math.ceil((WORDMARK.height + MARGIN * 2) / CELL) + 1;
const COUNT = COLUMNS * ROWS;

/** The longest step the wax ever takes, so a slow frame or a background tab cannot kick it. */
export const MAX_FRAME = 1 / 20;
const MAX_STEP = 1 / 110;

/** Cold wax is firm and heads home; warm wax is slack, slow and heavy. */
const COLD = { spring: 13, drag: 9, cohesion: 140 };
const WARM = { spring: 2.4, drag: 6, cohesion: 50 };
/** Past this much stretch the wax yields and lets go, where rubber would snap back. */
const YIELD = 13;
/** How quickly thickness and softness catch up with the shape, in 1/s. Wax softens faster. */
const RESHAPE = 9;
const SOFTEN = 20;
/** How strongly neighbors share speed, per grid cell. */
const VISCOSITY = 13;
const GRAVITY = 170;
const COOLING = 0.42;

/** A hovering pointer only stirs. A pressed one sticks. */
const STIR = { grip: 6, pull: 9, heat: 5 };
const GRAB = { grip: 60, pull: 170, heat: 7 };
/** How closely the goo tracks a finger, in 1/s. Low enough to lag behind it. */
const FOLLOW = 20;
/** A flick farther ahead than this pulls no harder, which caps how fast the goo can be dragged. */
const LEASH = 80;

/** Numbers per grid point in `Goo.vertices`: x, y, thickness, softness. */
export const VERTEX_SIZE = 4;

export interface Finger {
  /** Where the pointer is. */
  targetX: number;
  targetY: number;
  /** Where the goo feels it, trailing behind. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  /** Eased 0–1: touching the stage, and pressed. */
  presence: number;
  press: number;
  touching: boolean;
  pressed: boolean;
}

export interface Goo {
  readonly vertices: Float32Array;
  /** The box around every grid point: left, top, right, bottom. */
  readonly bounds: Float32Array;
  readonly fingers: Map<number, Finger>;
  /** Where the goo at this point of the wordmark is now. */
  readonly whereIs: (x: number, y: number) => readonly [number, number];
  /** Put every point home, still and cold, ready to take over from the splat. */
  readonly pour: () => void;
  /** Advance by one frame. Returns false once everything has come to rest. */
  readonly step: (seconds: number) => boolean;
}

export function createFinger(x: number, y: number, radius: number): Finger {
  return {
    targetX: x,
    targetY: y,
    x,
    y,
    vx: 0,
    vy: 0,
    radius,
    presence: 0,
    press: 0,
    touching: true,
    pressed: false,
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Wax runs most along the foot of each line, and in some columns more than others: the drips. */
function dripAt(x: number, y: number): number {
  const wave =
    0.5 +
    0.22 * Math.sin(x * 0.17 + 0.6) +
    0.18 * Math.sin(x * 0.27 + 2.1) +
    0.1 * Math.sin(x * 0.083 + 4.4);
  const foot = y < NET_TOP ? smoothstep(10, 90, y) : smoothstep(NET_TOP + 10, 180, y);
  return (0.2 + 4 * wave ** 4) * mix(0.3, 1, foot);
}

function moveFinger(finger: Finger, dt: number): void {
  const dx = finger.targetX - finger.x;
  const dy = finger.targetY - finger.y;
  const leash = FOLLOW * FOLLOW * Math.min(1, LEASH / (Math.hypot(dx, dy) + 0.0001));
  finger.vx += (leash * dx - 2 * FOLLOW * finger.vx) * dt;
  finger.vy += (leash * dy - 2 * FOLLOW * finger.vy) * dt;
  finger.x += finger.vx * dt;
  finger.y += finger.vy * dt;
  finger.presence += ((finger.touching ? 1 : 0) - finger.presence) * (1 - Math.exp(-dt * 9));
  finger.press += ((finger.pressed ? 1 : 0) - finger.press) * (1 - Math.exp(-dt * 14));
}

export function createGoo(): Goo {
  const homeX = new Float32Array(COUNT);
  const homeY = new Float32Array(COUNT);
  const drip = new Float32Array(COUNT);
  // Offsets from home, and their speeds.
  const ux = new Float32Array(COUNT);
  const uy = new Float32Array(COUNT);
  const vx = new Float32Array(COUNT);
  const vy = new Float32Array(COUNT);
  const heat = new Float32Array(COUNT);
  const pushX = new Float32Array(COUNT);
  const pushY = new Float32Array(COUNT);
  const grip = new Float32Array(COUNT);
  const vertices = new Float32Array(COUNT * VERTEX_SIZE);
  const bounds = new Float32Array(4);
  const fingers = new Map<number, Finger>();

  for (let i = 0; i < COUNT; i++) {
    const x = (i % COLUMNS) * CELL - MARGIN;
    const y = Math.floor(i / COLUMNS) * CELL - MARGIN;
    homeX[i] = x;
    homeY[i] = y;
    drip[i] = dripAt(x, y);
  }

  /** Collect what the fingers do to each point: a grip on its speed, a push, and warmth. */
  const applyFingers = (dt: number) => {
    pushX.fill(0);
    pushY.fill(0);
    grip.fill(0);
    for (const finger of fingers.values()) {
      moveFinger(finger, dt);
      const reach = finger.radius * finger.radius;
      const hold = mix(STIR.grip, GRAB.grip, finger.press) * finger.presence;
      const pull = mix(STIR.pull, GRAB.pull, finger.press) * finger.presence;
      const warm = mix(STIR.heat, GRAB.heat, finger.press) * finger.presence * dt;
      for (let i = 0; i < COUNT; i++) {
        const dx = finger.x - (homeX[i] ?? 0) - (ux[i] ?? 0);
        const dy = finger.y - (homeY[i] ?? 0) - (uy[i] ?? 0);
        const near = 1 - (dx * dx + dy * dy) / reach;
        if (near <= 0) continue;
        const weight = near * near;
        const held = weight * hold;
        grip[i] = (grip[i] ?? 0) + held;
        pushX[i] = (pushX[i] ?? 0) + held * finger.vx + weight * pull * dx;
        pushY[i] = (pushY[i] ?? 0) + held * finger.vy + weight * pull * dy;
        const h = heat[i] ?? 0;
        heat[i] = h + (1 - h) * Math.min(1, weight * warm);
      }
    }
  };

  /** One small step. Returns the fastest speed left in the wax. */
  const advance = (dt: number): number => {
    applyFingers(dt);

    for (let i = 0, column = 0; i < COUNT; i++, column = column === COLUMNS - 1 ? 0 : column + 1) {
      const left = column > 0 ? i - 1 : i;
      const right = column < COLUMNS - 1 ? i + 1 : i;
      const up = i >= COLUMNS ? i - COLUMNS : i;
      const down = i < COUNT - COLUMNS ? i + COLUMNS : i;
      const x = ux[i] ?? 0;
      const y = uy[i] ?? 0;
      const speedX = vx[i] ?? 0;
      const speedY = vy[i] ?? 0;
      const h = heat[i] ?? 0;
      const spring = mix(COLD.spring, WARM.spring, h);
      const stretchX = (ux[left] ?? 0) + (ux[right] ?? 0) + (ux[up] ?? 0) + (ux[down] ?? 0) - 4 * x;
      const stretchY = (uy[left] ?? 0) + (uy[right] ?? 0) + (uy[up] ?? 0) + (uy[down] ?? 0) - 4 * y;
      const cohesion =
        mix(COLD.cohesion, WARM.cohesion, h) /
        (1 + Math.sqrt(stretchX * stretchX + stretchY * stretchY) / YIELD);
      const shearX =
        (vx[left] ?? 0) + (vx[right] ?? 0) + (vx[up] ?? 0) + (vx[down] ?? 0) - 4 * speedX;
      const shearY =
        (vy[left] ?? 0) + (vy[right] ?? 0) + (vy[up] ?? 0) + (vy[down] ?? 0) - 4 * speedY;
      pushX[i] = (pushX[i] ?? 0) + spring * -x + cohesion * stretchX + VISCOSITY * shearX;
      pushY[i] =
        (pushY[i] ?? 0) +
        spring * -y +
        cohesion * stretchY +
        VISCOSITY * shearY +
        GRAVITY * h * (drip[i] ?? 0);
    }

    let fastest = 0;
    for (let i = 0; i < COUNT; i++) {
      const h = heat[i] ?? 0;
      // Drag is solved implicitly, so a strong grip can never overshoot.
      const slow = 1 / (1 + dt * (mix(COLD.drag, WARM.drag, h) + (grip[i] ?? 0)));
      const speedX = ((vx[i] ?? 0) + dt * (pushX[i] ?? 0)) * slow;
      const speedY = ((vy[i] ?? 0) + dt * (pushY[i] ?? 0)) * slow;
      vx[i] = speedX;
      vy[i] = speedY;
      ux[i] = (ux[i] ?? 0) + speedX * dt;
      uy[i] = (uy[i] ?? 0) + speedY * dt;
      const cooled = Math.max(0, h - (COOLING * h + 0.03) * dt);
      heat[i] = cooled;
      fastest = Math.max(fastest, Math.abs(speedX), Math.abs(speedY), (h - cooled) / dt);
    }
    return fastest;
  };

  /**
   * Thickness follows how far the wax is stretched; softness follows warmth and strain. Both
   * ease toward the current shape. Returns the largest change still to come.
   */
  const writeVertices = (seconds: number): number => {
    const reshape = 1 - Math.exp(-seconds * RESHAPE);
    const melt = 1 - Math.exp(-seconds * SOFTEN);
    let pending = 0;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0, column = 0; i < COUNT; i++, column = column === COLUMNS - 1 ? 0 : column + 1) {
      const left = column > 0 ? i - 1 : i;
      const right = column < COLUMNS - 1 ? i + 1 : i;
      const up = i >= COLUMNS ? i - COLUMNS : i;
      const down = i < COUNT - COLUMNS ? i + COLUMNS : i;
      const spanX = (right - left) * CELL;
      const spanY = ((down - up) / COLUMNS) * CELL;
      const xx = ((ux[right] ?? 0) - (ux[left] ?? 0)) / spanX;
      const yx = ((uy[right] ?? 0) - (uy[left] ?? 0)) / spanX;
      const xy = ((ux[down] ?? 0) - (ux[up] ?? 0)) / spanY;
      const yy = ((uy[down] ?? 0) - (uy[up] ?? 0)) / spanY;
      const area = Math.abs((1 + xx) * (1 + yy) - xy * yx);
      const strain = Math.sqrt(xx * xx + yx * yx + xy * xy + yy * yy);
      const soft = 1 - (1 - smoothstep(0, 0.75, heat[i] ?? 0)) * (1 - smoothstep(0, 0.6, strain));
      const at = i * VERTEX_SIZE;
      const x = (homeX[i] ?? 0) + (ux[i] ?? 0);
      const y = (homeY[i] ?? 0) + (uy[i] ?? 0);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      vertices[at] = x;
      vertices[at + 1] = y;
      const thick = Math.min(1.8, Math.max(0.46, 1 / Math.sqrt(area + 0.0001)));
      const thicken = thick - (vertices[at + 2] ?? 0);
      const soften = soft - (vertices[at + 3] ?? 0);
      vertices[at + 2] = (vertices[at + 2] ?? 0) + thicken * reshape;
      vertices[at + 3] = (vertices[at + 3] ?? 0) + soften * (soften > 0 ? melt : reshape);
      pending = Math.max(pending, Math.abs(thicken), Math.abs(soften));
    }
    bounds.set([minX, minY, maxX, maxY]);
    return pending;
  };

  writeVertices(Infinity);

  return {
    vertices,
    bounds,
    fingers,
    whereIs(x, y) {
      const i = Math.round((y + MARGIN) / CELL) * COLUMNS + Math.round((x + MARGIN) / CELL);
      return [x + (ux[i] ?? 0), y + (uy[i] ?? 0)];
    },
    pour() {
      for (const still of [ux, uy, vx, vy, heat]) still.fill(0);
      writeVertices(Infinity);
    },
    step(seconds) {
      const frame = Math.min(MAX_FRAME, Math.max(0, seconds));
      const steps = Math.max(1, Math.ceil(frame / MAX_STEP - 1e-6));
      let fastest = 0;
      for (let n = 0; n < steps; n++) fastest = advance(frame / steps);

      let fingersMoving = false;
      for (const [id, finger] of fingers) {
        if (!finger.touching && finger.presence < 0.001) fingers.delete(id);
        else if (
          !finger.touching ||
          finger.presence < 0.999 ||
          Math.abs(finger.press - (finger.pressed ? 1 : 0)) > 0.001 ||
          Math.hypot(finger.targetX - finger.x, finger.targetY - finger.y) > 0.05
        ) {
          fingersMoving = true;
        }
      }
      const pending = writeVertices(frame);
      return fingersMoving || fastest > 0.02 || pending > 0.002;
    },
  };
}
