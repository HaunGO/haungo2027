import { WORDMARK, type Finger } from './goo';

/**
 * The opening: three dollops of goo drop in and splat, one for each part of the word, then slowly
 * ooze into letters together. Each holds just the goo its letters need, so it lands about where it
 * belongs. It is a small particle fluid: neighbors push apart when squeezed and cling when
 * stretched, so every splat is different. While the outline is still runny, the wax in `goo.ts`
 * takes over in the same shape, and the outline then tightens until the letters are crisp.
 *
 * Lengths are wordmark units and times are seconds, as in `goo.ts`.
 */
export const SPACING = 4.2;
/**
 * How far a particle feels its neighbors, at full size. Short of the second ring of neighbors
 * (1.73 spacings), so clinging holds the sheet together without drawing it into a clump.
 */
const REACH = SPACING * 1.7;
/** Share of a squeeze undone per step, and how hard goo clings when pulled apart. */
const FIRMNESS = 0.24;
const CLING = 0.01;
/** How much of that push and pull turns into motion. Thick goo swallows most of it. */
const LIVELINESS = 0.35;
/** Runny as it hits, thick a moment later. */
const RUNNY = 2;
const THICK = 20;

const MAX_FRAME = 1 / 20;
const STEP = 1 / 120;
/**
 * A late frame takes longer steps, never more of them. Extra steps would make the next frame later
 * still, until the whole fall runs in slow motion on a phone.
 */
const MAX_STEPS = 2;

/**
 * Which dollop a place in the letters belongs to: .net, HAU, then NGO. The two that share a side are
 * a beat apart, so they never meet in the air.
 */
const DOLLOPS = 3;
function dollopAt(x: number, y: number): number {
  if (y > 97) return 0;
  return x < 220 ? 1 : 2;
}

/** Size of a drop far away and as it hits. At 1 the goo is a film as thin as the letters. */
const FAR = 0.4;
const NEAR = 0.55;

/** How far above the stage a drop waits, so all of it is out of sight. */
const CLEARANCE = 70;
/** How much taller a drop gets as it falls. */
const STRETCH = 0.35;
/** How wide and tall a drop splats, against an even disc. Its letters are wider than tall. */
const WIDE = 1.45;
const TALL = 0.95;
/** How quickly the glass slows the goo, in 1/s. */
const GRIP = 11;

const GATHER = 0.5;
/** Time between one dollop and the next. */
const BEAT = 0.16;
const FLIGHT = 0.34;
/** When all the goo starts oozing into letters, and how long it takes. */
const FORM = BEAT * (DOLLOPS - 1) + FLIGHT + 0.3;
const OOZE = 6;
/** The wax takes over early, while the outline is still too runny to tell the two apart. */
const HANDOVER = FORM + 0.9;
const HANDOVER_SECONDS = 1.5;

/** Numbers per particle in `Splat.points`: x, y, weight. */
export const POINT_SIZE = 3;

export interface Splat {
  readonly points: Float32Array;
  /** The box around every particle: left, top, right, bottom. */
  readonly bounds: Float32Array;
  /** 0–1. How far the wax has taken over from the fluid. */
  readonly settled: () => number;
  /** 0–1. How runny the outline is: round and loose on landing, 0 once the letters are crisp. */
  readonly runny: () => number;
  /**
   * Drop the goo in from above `top`, the upper edge of the stage. Given the wax's current shape,
   * it pulls that up off the stage first.
   */
  readonly start: (
    top: number,
    shape?: (x: number, y: number) => readonly [number, number],
  ) => void;
  /** Advance by one frame. Returns false once the word is crisp. */
  readonly step: (seconds: number, fingers: Iterable<Finger>) => boolean;
}

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Evenly spread points inside the letters, as x, y pairs. */
export function inkPoints(letters: readonly Path2D[]): Float32Array {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!context) return new Float32Array();
  context.canvas.width = WORDMARK.width;
  context.canvas.height = WORDMARK.height;
  for (const letter of letters) context.fill(letter);
  const { data } = context.getImageData(0, 0, WORDMARK.width, WORDMARK.height);
  const points: number[] = [];
  const rise = SPACING * 0.866;
  for (let row = 0; row * rise < WORDMARK.height; row++) {
    for (let x = row % 2 ? SPACING / 2 : 0; x < WORDMARK.width; x += SPACING) {
      const y = row * rise;
      const alpha = data[(Math.floor(y) * WORDMARK.width + Math.floor(x)) * 4 + 3] ?? 0;
      if (alpha > 127) points.push(x, y);
    }
  }
  return new Float32Array(points);
}

/**
 * Pair particles with places in the letters by halving both crowds again and again, so goo flows
 * to the nearest letter that needs it and streams never have to cross.
 */
function pairUp(
  particles: Uint16Array,
  places: Uint16Array,
  at: (particle: number, axis: 0 | 1) => number,
  home: Float32Array,
  pair: (particle: number, place: number) => void,
): void {
  const [particle, place] = [particles[0], places[0]];
  if (particle === undefined || place === undefined) return;
  if (particles.length === 1) {
    pair(particle, place);
    return;
  }
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of places) {
    const x = home[p * 2] ?? 0;
    const y = home[p * 2 + 1] ?? 0;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const axis = maxX - minX > maxY - minY ? 0 : 1;
  particles.sort((a, b) => at(a, axis) - at(b, axis));
  places.sort((a, b) => (home[a * 2 + axis] ?? 0) - (home[b * 2 + axis] ?? 0));
  const half = particles.length >> 1;
  pairUp(particles.subarray(0, half), places.subarray(0, half), at, home, pair);
  pairUp(particles.subarray(half), places.subarray(half), at, home, pair);
}

export function createSplat(home: Float32Array, random: () => number = Math.random): Splat {
  const count = home.length / 2;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const vx = new Float32Array(count);
  const vy = new Float32Array(count);
  const oldX = new Float32Array(count);
  const oldY = new Float32Array(count);
  const dome = new Float32Array(count).fill(1);
  const goalX = new Float32Array(count);
  const goalY = new Float32Array(count);
  const points = new Float32Array(count * POINT_SIZE);
  const bounds = new Float32Array(4);

  const next = new Int32Array(count);
  let cells = new Int32Array(0);
  let pairs = new Uint16Array(count * 64);
  let closeness = new Float32Array(count * 32);

  let clock = Infinity;
  let settled = 1;
  let runny = 0;
  /** Height at which the drops wait. */
  let above = 0;

  const dollopOf = Uint8Array.from({ length: count }, (_, i) =>
    dollopAt(home[i * 2] ?? 0, home[i * 2 + 1] ?? 0),
  );
  const dollops = Array.from({ length: DOLLOPS }, (_, id) => {
    const members = Uint16Array.from({ length: count }, (_, i) => i).filter(
      (i) => dollopOf[i] === id,
    );
    const middle = (axis: 0 | 1) =>
      members.reduce((sum, i) => sum + (home[i * 2 + axis] ?? 0), 0) / members.length;
    return {
      id,
      members,
      /** The middle of its letters. */
      x: middle(0),
      goal: middle(1),
      /** Its height now, and as a replay began. */
      y: middle(1),
      from: middle(1),
      stretch: 1,
      /** Radius of the even film this goo makes at full size. */
      full: Math.sqrt((members.length * SPACING * SPACING * 0.866) / Math.PI),
    };
  }).filter(({ members }) => members.length > 0);
  type Dollop = (typeof dollops)[number];

  // Per dollop, looked up for every pair of neighbors.
  const size = new Float32Array(DOLLOPS).fill(1);
  const viscosity = new Float32Array(DOLLOPS);
  const landed = new Uint8Array(DOLLOPS).fill(1);
  /** A ball in the air moves in one piece, so its particles have nothing to work out. */
  const rigid = new Uint8Array(DOLLOPS);

  /** Move a dollop to a new height in one piece, scaling it on the way. */
  const lift = (dollop: Dollop, height: number, stretch: number, growth = 1) => {
    const taller = growth * (stretch / dollop.stretch);
    const wider = growth * (dollop.stretch / stretch);
    for (const i of dollop.members) {
      x[i] = dollop.x + ((x[i] ?? 0) - dollop.x) * wider;
      y[i] = height + ((y[i] ?? 0) - dollop.y) * taller;
    }
    dollop.y = height;
    dollop.stretch = stretch;
  };

  /** Radius of a dollop now, as if it were an even disc. */
  const spread = (dollop: Dollop) => {
    let sum = 0;
    for (const i of dollop.members) {
      sum += ((x[i] ?? 0) - dollop.x) ** 2 + ((y[i] ?? 0) - dollop.y) ** 2;
    }
    return Math.sqrt((2 * sum) / dollop.members.length);
  };

  const measure = () => {
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < count; i++) {
      const px = x[i] ?? 0;
      const py = y[i] ?? 0;
      if (px < left) left = px;
      if (px > right) right = px;
      if (py < top) top = py;
      if (py > bottom) bottom = py;
    }
    bounds.set([left, top, right, bottom]);
  };

  /**
   * List every pair of neighbors and how close they are, 0–1. Returns how many there are. A ball in
   * the air passes in front of the goo on the glass without touching it.
   */
  const findPairs = (): number => {
    let largest = 0;
    for (const { id } of dollops) if (!rigid[id]) largest = Math.max(largest, size[id] ?? 1);
    if (largest === 0) return 0;
    const reach = REACH * largest;
    measure();
    const [left = 0, top = 0, right = 0, bottom = 0] = bounds;
    const columns = Math.floor((right - left) / reach) + 1;
    const rows = Math.floor((bottom - top) / reach) + 1;
    if (cells.length < columns * rows) cells = new Int32Array(columns * rows);
    cells.fill(-1);
    let found = 0;
    for (let i = 0; i < count; i++) {
      const mine = dollopOf[i] ?? 0;
      if (rigid[mine]) continue;
      const px = x[i] ?? 0;
      const py = y[i] ?? 0;
      const column = Math.floor((px - left) / reach);
      const row = Math.floor((py - top) / reach);
      for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
        for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c++) {
          for (let j = cells[r * columns + c] ?? -1; j >= 0; j = next[j] ?? -1) {
            const dx = (x[j] ?? 0) - px;
            const dy = (y[j] ?? 0) - py;
            const squared = dx * dx + dy * dy;
            const other = dollopOf[j] ?? 0;
            if (mine !== other && !(landed[mine] && landed[other])) continue;
            const near = (REACH * ((size[mine] ?? 1) + (size[other] ?? 1))) / 2;
            if (squared >= near * near) continue;
            if (found === closeness.length) {
              const morePairs = new Uint16Array(pairs.length * 2);
              const moreCloseness = new Float32Array(closeness.length * 2);
              morePairs.set(pairs);
              moreCloseness.set(closeness);
              pairs = morePairs;
              closeness = moreCloseness;
            }
            pairs[found * 2] = i;
            pairs[found * 2 + 1] = j;
            closeness[found] = 1 - Math.sqrt(squared) / near;
            found++;
          }
        }
      }
      const cell = row * columns + column;
      next[i] = cells[cell] ?? -1;
      cells[cell] = i;
    }
    return found;
  };

  /** Squeezed goo pushes apart, stretched goo clings, and neighbors drag one another along. */
  const relax = (dt: number) => {
    const found = findPairs();
    for (let n = 0; n < found; n++) {
      const i = pairs[n * 2] ?? 0;
      const j = pairs[n * 2 + 1] ?? 0;
      const near = closeness[n] ?? 0;
      const thick = viscosity[dollopOf[i] ?? 0] ?? 0;
      const alike = near * Math.min(0.4, thick * dt) * 0.5;
      const shiftX = ((vx[j] ?? 0) - (vx[i] ?? 0)) * alike;
      const shiftY = ((vy[j] ?? 0) - (vy[i] ?? 0)) * alike;
      vx[i] = (vx[i] ?? 0) + shiftX;
      vy[i] = (vy[i] ?? 0) + shiftY;
      vx[j] = (vx[j] ?? 0) - shiftX;
      vy[j] = (vy[j] ?? 0) - shiftY;
    }
    for (let i = 0; i < count; i++) {
      oldX[i] = x[i] ?? 0;
      oldY[i] = y[i] ?? 0;
      x[i] = (x[i] ?? 0) + (vx[i] ?? 0) * dt;
      y[i] = (y[i] ?? 0) + (vy[i] ?? 0) * dt;
    }
    for (let n = 0; n < found; n++) {
      const i = pairs[n * 2] ?? 0;
      const j = pairs[n * 2 + 1] ?? 0;
      const dx = (x[j] ?? 0) - (x[i] ?? 0);
      const dy = (y[j] ?? 0) - (y[i] ?? 0);
      const apart = Math.hypot(dx, dy) + 0.0001;
      const scale = ((size[dollopOf[i] ?? 0] ?? 1) + (size[dollopOf[j] ?? 0] ?? 1)) / 2;
      const spacing = SPACING * scale;
      const reach = REACH * scale;
      const push =
        apart < spacing
          ? (FIRMNESS * (spacing - apart)) / apart
          : apart < reach
            ? (-CLING * spacing * Math.sin((Math.PI * (apart - spacing)) / (reach - spacing))) /
              apart
            : 0;
      x[i] = (x[i] ?? 0) - dx * push;
      y[i] = (y[i] ?? 0) - dy * push;
      x[j] = (x[j] ?? 0) + dx * push;
      y[j] = (y[j] ?? 0) + dy * push;
    }
    for (let i = 0; i < count; i++) {
      // What the neighbors did, beyond the particle's own motion.
      const speedX = vx[i] ?? 0;
      const speedY = vy[i] ?? 0;
      vx[i] = speedX + (((x[i] ?? 0) - (oldX[i] ?? 0)) / dt - speedX) * LIVELINESS;
      vy[i] = speedY + (((y[i] ?? 0) - (oldY[i] ?? 0)) / dt - speedY) * LIVELINESS;
    }
  };

  /** The hit: everything flies outward, and a few random jets fly farther. */
  const burst = (dollop: Dollop) => {
    const jets = Array.from({ length: 8 }, (_, i) => ({
      angle: ((i + random() * 0.8) / 8) * Math.PI * 2,
      width: 0.2 + random() * 0.15,
      speed: random(),
    }));
    const radius = spread(dollop);
    for (const i of dollop.members) {
      const dx = (x[i] ?? 0) - dollop.x;
      const dy = (y[i] ?? 0) - dollop.y;
      // Where it sits in the drop, leaving out the stretch.
      const acrossX = dx * dollop.stretch;
      const acrossY = dy / dollop.stretch;
      const out = Math.min(1.1, Math.hypot(acrossX, acrossY) / radius);
      const angle = Math.atan2(acrossY, acrossX);
      let jet = 0;
      for (const { angle: toward, width, speed } of jets) {
        const turn = Math.atan2(Math.sin(angle - toward), Math.cos(angle - toward));
        jet += 0.65 * speed * Math.exp(-((turn / width) ** 2)) * out ** 3;
      }
      const reach = dollop.full * (out * (0.9 + random() * 0.2) + jet);
      // Just fast enough to come to rest there, a little lower than it hit.
      vx[i] = (Math.cos(angle) * reach * WIDE - dx) * GRIP;
      vy[i] = (Math.sin(angle) * reach * TALL - dy) * GRIP + 60;
    }
  };

  const findLetters = ({ members }: Dollop) => {
    pairUp(
      members.slice(),
      members.slice(),
      (particle, axis) => (axis === 0 ? x[particle] : y[particle]) ?? 0,
      home,
      (particle, place) => {
        goalX[particle] = home[place * 2] ?? 0;
        goalY[particle] = home[place * 2 + 1] ?? 0;
      },
    );
  };

  /** Move one dollop along: balled up and waiting, in the air, or on the glass. */
  const carry = (dollop: Dollop, dt: number, fingers: readonly Finger[]) => {
    const { id, members, full } = dollop;
    const time = clock - id * BEAT;
    const reached = (moment: number) => time - dt < moment && time >= moment;
    const now = size[id] ?? 1;

    let drag = 3;
    let gravity = 0;
    let inward = 0;
    const homeward = smoothstep(FORM, FORM + 2, clock);
    if (time < 0) {
      const risen = Math.min(1, clock / GATHER + 1);
      lift(dollop, dollop.from + (above - dollop.from) * risen ** 2.5, 1);
      // The goo thickens as it gathers.
      size[id] = Math.max(FAR, Math.min(now, spread(dollop) / full));
      inward = 9 * smoothstep(-GATHER, -GATHER * 0.6, clock);
      drag = 6;
    } else if (time - dt < FLIGHT) {
      // Falling faster and faster, and growing as it comes near.
      const flown = Math.min(1, time / FLIGHT);
      const grown = Math.max(now, FAR / (1 - flown * (1 - FAR / NEAR)));
      const fallen = 0.3 * flown + 0.7 * flown ** 2;
      size[id] = grown;
      lift(dollop, above + (dollop.goal - above) * fallen, 1 + STRETCH * flown, grown / now);
    } else {
      size[id] = now + (1 - now) * (1 - Math.exp(-dt * 26));
      drag = GRIP;
      gravity = 120 * smoothstep(FLIGHT + 0.1, FLIGHT + 0.4, time) * (1 - homeward);
    }
    if (reached(FLIGHT)) burst(dollop);
    if (clock - dt < FORM && clock >= FORM) findLetters(dollop);
    landed[id] = time >= FLIGHT ? 1 : 0;
    const balled = time >= 0 || (clock >= 0 && size[id] === Math.fround(FAR));
    rigid[id] = !landed[id] && balled ? 1 : 0;
    const thickened = time < FLIGHT ? 1 : smoothstep(FLIGHT + 0.08, FLIGHT + 0.35, time);
    viscosity[id] = RUNNY + (THICK - RUNNY) * thickened;

    // Fingers are on the glass, so they catch the goo once it gets there.
    const caught = smoothstep(FLIGHT, FLIGHT + 0.2, time);
    const slow = Math.exp(-drag * dt);
    const steer = 1 - Math.exp(-26 * smoothstep(FORM, FORM + 0.4, clock) * dt);
    const pull = 0.5 + 3.5 * homeward;
    const radius = full * (size[id] ?? 1);
    for (const i of members) {
      const px = x[i] ?? 0;
      const py = y[i] ?? 0;
      let speedX = (vx[i] ?? 0) * slow;
      let speedY = (vy[i] ?? 0) * slow + gravity * dt;
      const away = Math.hypot(px - dollop.x, py - dollop.y) + 0.0001;
      if (inward > 0) {
        // Toward a ball of the right size, so the goo never crams into a point.
        const rush = inward * Math.max(0, 1 - (full * FAR * 0.5) / away);
        const hurry = 1 - Math.exp(-14 * dt);
        speedX += ((dollop.x - px) * rush - speedX) * hurry;
        speedY += ((dollop.y - py) * rush - speedY) * hurry;
      }
      if (steer > 0) {
        speedX += (((goalX[i] ?? 0) - px) * pull - speedX) * steer;
        speedY += (((goalY[i] ?? 0) - py) * pull - speedY) * steer;
      }
      for (const finger of fingers) {
        const dx = finger.x - px;
        const dy = finger.y - py;
        const near = 1 - (dx * dx + dy * dy) / (finger.radius * finger.radius);
        if (near <= 0) continue;
        const grip =
          1 - Math.exp(-near * near * (6 + 50 * finger.press) * finger.presence * caught * dt);
        speedX += (finger.vx + dx * 3 - speedX) * grip;
        speedY += (finger.vy + dy * 3 - speedY) * grip;
      }
      vx[i] = rigid[id] ? 0 : speedX;
      vy[i] = rigid[id] ? 0 : speedY;
      // A ball is thick in the middle; on the glass it flattens to an even film.
      const round =
        time < FLIGHT ? 0.6 + 1.5 * Math.sqrt(Math.max(0, 1 - (away / radius) ** 2)) : 1;
      const flatten = time < FLIGHT ? 14 : 7;
      dome[i] = (dome[i] ?? 1) + (round - (dome[i] ?? 1)) * (1 - Math.exp(-flatten * dt));
    }
  };

  const advance = (dt: number, fingers: readonly Finger[]) => {
    clock += dt;
    if (clock < 0) settled *= Math.exp(-dt * 22);
    else settled = smoothstep(HANDOVER, HANDOVER + HANDOVER_SECONDS, clock);
    // Eases out, so the last and most delicate part of the change is the slowest.
    const oozed = Math.min(1, Math.max(0, (clock - FORM - 0.2) / (OOZE - 0.2)));
    const loose = (1 - oozed) ** 1.7;
    runny += (loose - runny) * (1 - Math.exp(-dt * 14));
    // The wax has fully taken over, so nobody sees the particles any more.
    if (settled === 1) return;
    for (const dollop of dollops) carry(dollop, dt, fingers);
    relax(dt);
  };

  return {
    points,
    bounds,
    settled: () => settled,
    runny: () => runny,
    start(top, shape) {
      above = top - CLEARANCE;
      vx.fill(0);
      vy.fill(0);
      if (shape) {
        // Thrown again while it is still in the air or on the glass: carry on from there.
        if (settled === 1) {
          for (let i = 0; i < count; i++) {
            [x[i], y[i]] = shape(home[i * 2] ?? 0, home[i * 2 + 1] ?? 0);
          }
          size.fill(1);
          for (const dollop of dollops) dollop.y = dollop.goal;
        }
        for (const dollop of dollops) {
          dollop.from = dollop.y;
          dollop.stretch = 1;
        }
        clock = -GATHER;
        return;
      }
      settled = 0;
      runny = 1;
      clock = 0;
      size.fill(FAR);
      const ball = Math.sqrt((SPACING * SPACING * 0.866) / Math.PI) * FAR;
      for (const dollop of dollops) {
        dollop.y = dollop.from = above;
        dollop.stretch = 1;
        dollop.members.forEach((i, n) => {
          const away = Math.sqrt(n + 0.5) * ball;
          x[i] = dollop.x + Math.cos(n * 2.39996) * away;
          y[i] = dollop.y + Math.sin(n * 2.39996) * away;
          dome[i] = 0.6 + 1.5 * Math.sqrt(1 - n / dollop.members.length);
        });
      }
    },
    step(seconds, fingers) {
      if (clock === Infinity) return false;
      // Two frames can share a timestamp, and then no time has passed.
      if (seconds <= 0) return true;
      const frame = Math.min(MAX_FRAME, seconds);
      const steps = Math.min(MAX_STEPS, Math.max(1, Math.round(frame / STEP)));
      const touching = [...fingers];
      for (let n = 0; n < steps; n++) advance(frame / steps, touching);
      for (const { id, members } of dollops) {
        const weight = (size[id] ?? 1) ** 2;
        for (const i of members) {
          points[i * POINT_SIZE] = x[i] ?? 0;
          points[i * POINT_SIZE + 1] = y[i] ?? 0;
          points[i * POINT_SIZE + 2] = (dome[i] ?? 1) * weight;
        }
      }
      measure();
      if (clock > FORM + OOZE && runny < 0.001) {
        clock = Infinity;
        runny = 0;
      }
      return true;
    },
  };
}
