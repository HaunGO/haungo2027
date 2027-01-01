/**
 * Spark particle system for HAUNGO.net.
 * Pure, framework-free simulation: target sampling from the rasterized Georgia wordmark,
 * spring/swirl materialization, living fizzle, and pointer/touch scatter.
 * Coordinates are CSS pixels inside the stage canvas.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Target extends Point {
  /** 0..1 ink coverage at this sample. */
  coverage: number;
  /** 0..1 position across the wordmark, left to right (used to sweep the intro). */
  u: number;
}

export const SPARK_INK = { r: 233, g: 229, b: 221 } as const;

/** Particle spacing as a fraction of the wordmark width. */
export const SPARK_STEP_RATIO = 1 / 170;

export const SPARK_STEP_LIMITS = { min: 2, max: 5.5 } as const;

/** Phones: far fewer sparks, spaced wider. The crisp letters cover the gaps once they land. */
export const SPARK_STEP_PHONE = 4;

/** Alpha (0..255) above which a raster pixel counts as letter ink. */
export const SPARK_ALPHA_MIN = 96;

/** Pointer influence radius, as a fraction of wordmark width. */
export const SCATTER_RADIUS_RATIO = 0.11;
export const SCATTER_RADIUS_LIMITS = { min: 48, max: 130 } as const;
export const TOUCH_RADIUS_SCALE = 1.7;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

export function sparkStep(wordmarkWidth: number, phone = false): number {
  if (phone) return SPARK_STEP_PHONE;
  return clamp(wordmarkWidth * SPARK_STEP_RATIO, SPARK_STEP_LIMITS.min, SPARK_STEP_LIMITS.max);
}

export function scatterRadius(wordmarkWidth: number, touch: boolean): number {
  const base = clamp(
    wordmarkWidth * SCATTER_RADIUS_RATIO,
    SCATTER_RADIUS_LIMITS.min,
    SCATTER_RADIUS_LIMITS.max,
  );
  return touch ? base * TOUCH_RADIUS_SCALE : base;
}

/**
 * Deterministic pseudo-random in [0, 1) from two numbers, so jitter is stable per particle.
 */
export function hash2(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Collect target points on a regular grid over a raster of the wordmark.
 * `data` is RGBA (as from getImageData). Offsets shift targets into stage coordinates.
 */
export function sampleTargets(
  data: ArrayLike<number>,
  width: number,
  height: number,
  step: number,
  offsetX = 0,
  offsetY = 0,
  alphaMin = SPARK_ALPHA_MIN,
): Target[] {
  const targets: Target[] = [];
  if (width <= 0 || height <= 0 || step <= 0) return targets;
  const rows = Math.ceil(height / step);
  const cols = Math.ceil(width / step);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = Math.floor(col * step);
      const y0 = Math.floor(row * step);
      const x1 = Math.min(width, Math.ceil((col + 1) * step));
      const y1 = Math.min(height, Math.ceil((row + 1) * step));
      let sum = 0;
      let count = 0;
      let cx = 0;
      let cy = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const a = data[(y * width + x) * 4 + 3] ?? 0;
          sum += a;
          count++;
          cx += a * (x + 0.5);
          cy += a * (y + 0.5);
        }
      }
      if (count === 0) continue;
      const coverage = sum / count / 255;
      const peak = peakAlpha(data, width, x0, y0, x1, y1);
      // Keep cells that are mostly ink, plus thin strokes whose centre pixel is solid.
      if (peak < alphaMin && coverage * 255 < alphaMin) continue;
      const x = sum > 0 ? cx / sum : (x0 + x1) / 2;
      const y = sum > 0 ? cy / sum : (y0 + y1) / 2;
      targets.push({
        x: x + offsetX,
        y: y + offsetY,
        coverage: clamp01(coverage),
        u: width > 0 ? x / width : 0,
      });
    }
  }
  return targets;
}

function peakAlpha(
  data: ArrayLike<number>,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number {
  let peak = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const a = data[(y * width + x) * 4 + 3] ?? 0;
      if (a > peak) peak = a;
    }
  }
  return peak;
}

export interface Particle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  /** Seconds since creation. */
  age: number;
  /** Seconds before this particle starts flying toward its target (intro). */
  delay: number;
  /** Swirl direction and strength during materialization. */
  swirl: number;
  /** Twinkle phase. */
  phase: number;
  /** Per-particle random seeds. */
  seed: number;
  seed2: number;
  /** Size multiplier. */
  size: number;
  /** >0 while the particle is a free fizzling ember (seconds remaining). */
  fizzle: number;
  /** Total fizzle duration, for fade curves. */
  fizzleTotal: number;
  /** 0..1 how "excited" (scattered) the particle is; drives glow and colour. */
  heat: number;
  coverage: number;
  /** True while knocked loose by the pointer; used to dissolve the crisp ink locally. */
  knocked: boolean;
}

export interface Stage {
  width: number;
  height: number;
  wordmark: { x: number; y: number; width: number; height: number };
}

export interface PointerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
  touch: boolean;
  /** Set true on pointer down to trigger a burst. */
  burst: boolean;
}

export interface SimOptions {
  random?: () => number;
}

/** Seconds the intro eruption lasts before most particles are home. */
export const INTRO_DURATION = 3.2;

export function createParticle(
  target: Target,
  stage: Stage,
  index: number,
  intro: boolean,
  random: () => number = Math.random,
): Particle {
  const seed = random();
  const seed2 = random();
  const p: Particle = {
    x: target.x,
    y: target.y,
    px: target.x,
    py: target.y,
    vx: 0,
    vy: 0,
    tx: target.x,
    ty: target.y,
    age: 0,
    delay: 0,
    swirl: (seed2 - 0.5) * 2,
    phase: seed * Math.PI * 2,
    seed,
    seed2,
    size: 0.75 + seed2 * 0.6,
    fizzle: 0,
    fizzleTotal: 0,
    heat: 0,
    coverage: target.coverage,
    knocked: false,
  };
  if (intro) spawnFromField(p, stage, target, index);
  return p;
}

/** Place a particle out in the light-field, ready to fly in. */
export function spawnFromField(p: Particle, stage: Stage, target: Target, index: number): void {
  const cx = stage.wordmark.x + stage.wordmark.width / 2;
  const cy = stage.wordmark.y + stage.wordmark.height / 2;
  const angle = hash2(index, p.seed) * Math.PI * 2;
  const spread = 0.55 + hash2(index, p.seed2) * 0.9;
  const rx = Math.max(stage.width * 0.42, stage.wordmark.width * 0.75) * spread;
  const ry = Math.max(stage.height * 0.42, stage.wordmark.height * 1.4) * spread;
  p.x = cx + Math.cos(angle) * rx;
  p.y = cy + Math.sin(angle) * ry;
  // Drift upward slightly like embers rising.
  p.vx = (hash2(p.seed, index) - 0.5) * 60;
  p.vy = -20 - hash2(p.seed2, index) * 50;
  p.px = p.x;
  p.py = p.y;
  p.delay = 0.15 + target.u * 0.9 + hash2(index, 7.3) * 0.55;
  p.heat = 1;
  p.age = 0;
}

export function createParticles(
  targets: readonly Target[],
  stage: Stage,
  intro: boolean,
  random: () => number = Math.random,
): Particle[] {
  return targets.map((target, index) => createParticle(target, stage, index, intro, random));
}

/**
 * Move existing particles onto new targets (after resize) without restarting the intro.
 * Extra particles are created settled; surplus ones are dropped.
 */
export function retargetParticles(
  particles: Particle[],
  targets: readonly Target[],
  stage: Stage,
  random: () => number = Math.random,
): Particle[] {
  const next: Particle[] = [];
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (!target) continue;
    const existing = particles[i];
    if (existing) {
      const dx = target.x - existing.tx;
      const dy = target.y - existing.ty;
      existing.tx = target.x;
      existing.ty = target.y;
      existing.x += dx;
      existing.y += dy;
      existing.px += dx;
      existing.py += dy;
      existing.coverage = target.coverage;
      next.push(existing);
    } else {
      next.push(createParticle(target, stage, i, false, random));
    }
  }
  return next;
}

/** Spring stiffness and damping while homing. */
export const SPRING = { stiffness: 34, damping: 8.2 } as const;
/** Softer spring while a particle is still waiting/erupting. */
const DRIFT_DAMPING = 1.1;

export interface StepContext {
  time: number;
  stage: Stage;
  pointer: PointerState;
  wordmarkWidth: number;
  /** 0..1 global settle progress used to fade the crisp wordmark in. */
  intro: boolean;
  /** True while sparks drift freely in the video light-field before the peak pulls them in. */
  gather?: boolean;
  /** Multiplier on the homing spring (used to finish condensation on the video beat). */
  pull?: number;
  /** 0..1 intensity of the fire/geyser, drives how lively the drifting sparks are. */
  energy?: number;
}

/**
 * Advance one particle by dt seconds.
 */
export function stepParticle(p: Particle, dt: number, ctx: StepContext): void {
  p.px = p.x;
  p.py = p.y;
  p.age += dt;

  const gathering = ctx.gather === true;
  const waiting = gathering || p.age < p.delay;
  const pointer = ctx.pointer;
  const radius = scatterRadius(ctx.wordmarkWidth, pointer.touch);

  // Pointer scatter.
  if (pointer.active || pointer.burst) {
    const dx = p.x - pointer.x;
    const dy = p.y - pointer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      const falloff = 1 - smoothstep(dist / radius);
      const nx = dist > 0.001 ? dx / dist : Math.cos(p.phase);
      const ny = dist > 0.001 ? dy / dist : Math.sin(p.phase);
      const push = (pointer.burst ? 1500 : 520) * falloff;
      // Swirl tangentially so the burst curls rather than just radiating.
      const tangent = p.swirl >= 0 ? 1 : -1;
      p.vx += (nx * push + -ny * tangent * push * 0.55 + pointer.vx * 9 * falloff) * dt * 6;
      p.vy += (ny * push + nx * tangent * push * 0.55 + pointer.vy * 9 * falloff) * dt * 6;
      p.heat = Math.max(p.heat, falloff);
      if (!gathering && falloff > 0.15) p.knocked = true;
      if (pointer.burst && falloff > 0.2) {
        p.fizzleTotal = 0.9 + p.seed * 0.8;
        p.fizzle = p.fizzleTotal;
      }
    }
  }

  if (p.fizzle > 0) {
    p.fizzle = Math.max(0, p.fizzle - dt);
    // Embers rise gently.
    p.vy -= 26 * dt;
    p.vx += Math.sin(ctx.time * 5 + p.phase) * 40 * dt;
  }

  if (waiting) {
    // Float in the light-field like rising embers before igniting toward the wordmark.
    const energy = gathering ? (ctx.energy ?? 0.4) : 0.3;
    p.vx += Math.sin(ctx.time * 1.3 + p.phase) * (30 + energy * 90) * dt;
    p.vy += (Math.cos(ctx.time * 1.1 + p.phase) * 20 - 12 - energy * (30 + p.seed * 60)) * dt;
    const damp = Math.exp(-DRIFT_DAMPING * dt);
    p.vx *= damp;
    p.vy *= damp;
  } else {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy);
    // Swirl fades as the particle gets close, so it snaps crisply into place.
    const swirlAmount = clamp01(dist / (ctx.wordmarkWidth * 0.25)) * p.swirl;
    const travel = clamp01((p.age - p.delay) / 1.2);
    const swirlForce = swirlAmount * (1 - travel) * 260;
    const pull = ctx.pull ?? 1;
    let ax = dx * SPRING.stiffness * pull - p.vx * SPRING.damping * Math.sqrt(pull);
    let ay = dy * SPRING.stiffness * pull - p.vy * SPRING.damping * Math.sqrt(pull);
    if (dist > 0.001) {
      ax += (-dy / dist) * swirlForce;
      ay += (dx / dist) * swirlForce;
    }
    // Free embers feel a weaker pull so they linger before re-coalescing.
    if (p.fizzle > 0) {
      const loose = 0.18 + 0.82 * (1 - p.fizzle / Math.max(0.001, p.fizzleTotal));
      ax = dx * SPRING.stiffness * loose - p.vx * SPRING.damping * 0.7;
      ay = dy * SPRING.stiffness * loose - p.vy * SPRING.damping * 0.7;
    }
    p.vx += ax * dt;
    p.vy += ay * dt;
  }

  // Settled shimmer: tiny living jitter.
  const settled = Math.hypot(p.tx - p.x, p.ty - p.y) < 2 && p.fizzle <= 0;
  if (settled) {
    p.x += Math.sin(ctx.time * 2.1 + p.phase) * 0.12;
    p.y += Math.cos(ctx.time * 1.7 + p.phase * 1.3) * 0.12;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (gathering) {
    // Rising embers recycle from the bottom once they drift off the top or sides.
    const { width, height } = ctx.stage;
    if (p.y < -20) {
      p.y = height + 10;
      p.py = p.y;
    }
    if (p.x < -20) p.x = width + 20;
    else if (p.x > width + 20) p.x = -20;
    p.heat = Math.max(p.heat, 0.45 + (ctx.energy ?? 0.4) * 0.5);
  }

  // Snap when essentially home and slow, to keep the letterforms crisp.
  if (
    !waiting &&
    p.fizzle <= 0 &&
    Math.hypot(p.tx - p.x, p.ty - p.y) < 0.35 &&
    Math.hypot(p.vx, p.vy) < 6
  ) {
    p.x = p.tx;
    p.y = p.ty;
    p.vx = 0;
    p.vy = 0;
    p.knocked = false;
  }
  if (p.knocked && Math.hypot(p.tx - p.x, p.ty - p.y) < 1.2) p.knocked = false;

  const speed = Math.hypot(p.vx, p.vy);
  const displacement = Math.hypot(p.tx - p.x, p.ty - p.y);
  const excitement = Math.max(
    clamp01(speed / 260),
    clamp01(displacement / (ctx.wordmarkWidth * 0.2)),
  );
  p.heat += (excitement - p.heat) * (1 - Math.exp(-dt / 0.25));
}

/**
 * Living fizzle: pick a few settled edge particles to spark off and drift before returning.
 * Returns how many were released.
 */
export function releaseFizzles(
  particles: Particle[],
  _time: number,
  count: number,
  random: () => number = Math.random,
): number {
  if (particles.length === 0 || count <= 0) return 0;
  let released = 0;
  for (let i = 0; i < count; i++) {
    const index = Math.floor(random() * particles.length) % particles.length;
    const p = particles[index];
    if (!p || p.fizzle > 0) continue;
    if (Math.hypot(p.tx - p.x, p.ty - p.y) > 1.5) continue;
    p.fizzleTotal = 0.8 + random() * 1.1;
    p.fizzle = p.fizzleTotal;
    const angle = random() * Math.PI * 2;
    const speed = 30 + random() * 70;
    p.vx += Math.cos(angle) * speed;
    p.vy += Math.sin(angle) * speed - 35;
    p.heat = 1;
    released++;
  }
  return released;
}

/** Mean distance of particles from their targets. */
export function meanError(particles: readonly Particle[]): number {
  if (particles.length === 0) return 0;
  let sum = 0;
  for (const p of particles) sum += Math.hypot(p.tx - p.x, p.ty - p.y);
  return sum / particles.length;
}

/** Share of particles within `tolerance` px of their target. */
export function settledShare(particles: readonly Particle[], tolerance = 1.5): number {
  if (particles.length === 0) return 1;
  let settled = 0;
  for (const p of particles) {
    if (Math.hypot(p.tx - p.x, p.ty - p.y) <= tolerance) settled++;
  }
  return settled / particles.length;
}

/** Twinkle brightness 0..1 for a particle at a time. */
export function twinkle(p: Particle, time: number): number {
  const t = 0.5 + 0.5 * Math.sin(time * (3 + p.seed * 5) + p.phase);
  return t * t;
}

/** Video time (s) when the peak geyser starts pulling sparks into the logo. */
export const PEAK_PULL_START = 25;
/** Video time (s) when the logo should be fully formed. */
export const PEAK_PULL_END = 33;

/**
 * Logo formation for the video timeline.
 * 0 while the fire and geyser play, easing to 1 across the peak, and staying 1 afterwards.
 */
export function videoFormation(videoTime: number): number {
  if (videoTime <= PEAK_PULL_START) return 0;
  if (videoTime >= PEAK_PULL_END) return 1;
  return smoothstep((videoTime - PEAK_PULL_START) / (PEAK_PULL_END - PEAK_PULL_START));
}

/** Geyser intensity over the video timeline, 0..1 (ramps up 13–16 s, eases off 30–33 s). */
export function videoEnergy(videoTime: number): number {
  const rise = smoothstep((videoTime - 11) / 5);
  const fall = 1 - smoothstep((videoTime - 30) / 3);
  return Math.max(0.12, Math.min(rise, fall));
}
