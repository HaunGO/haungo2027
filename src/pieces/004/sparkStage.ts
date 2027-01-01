/**
 * Canvas stage that renders the Spark materialization of the Georgia HAUNGO.net wordmark.
 */
import wordmarkSvg from './assets/wordmark-letters.svg?raw';
import {
  clamp01,
  createParticles,
  hash2,
  meanError,
  retargetParticles,
  sampleTargets,
  settledShare,
  sparkStep,
  stepParticle,
  videoEnergy,
  twinkle,
  type Particle,
  type PointerState,
  type Stage,
  type Target,
} from './sparks';
import {
  createProceduralSource,
  createVideoSource,
  pickBundledVideo,
  VIDEO_TRIM_START,
  VIDEO_TRIM_END,
  VIDEO_FADE_SECONDS,
  DESKTOP_CLIP,
  FULL_CLIP,
  PHONE_CLIP,
  PHONE_CLIP_FILE,
  type Clip,
  type SparkSource,
} from './videoSource';

export const bundledVideos = import.meta.glob('./assets/*.{mp4,webm,mov,m4v}', {
  eager: true,
  import: 'default',
});

const VIEWBOX = { width: 435, height: 183 } as const;

/**
 * Spark timeline, in seconds of the original source clip (playback runs 8 -> 35.5).
 * Tune these four numbers to retime the sparks.
 */
/** Sparks emerge from the geyser and start flying. The opening before this is pure video. (5 s into playback.) */
const SPARKS_APPEAR = 13;
/** Sparks begin resolving into the logo, after 3 s of free flight. (8 s into playback.) */
const COALESCE_START = 16;
/** Every spark is locked into the logo by this time (same on desktop and phone). */
const CONDENSE_DONE = 19.8;
/**
 * Each spark leaves the fountain at its own moment, spread over this many seconds after
 * COALESCE_START, so the handoff never redirects every spark at once.
 */
const DEPART_SPREAD = 1.7;
/** Shortest flight a spark gets from leaving the fountain to landing in the logo. */
const MIN_FLIGHT = 1.6;
/** Share of the logo particles drawn while swirling, so the real geyser stays readable. */
const SWIRL_VISIBLE_SHARE = 0.34;

/** Ambient sparks that keep drifting after the logo forms, even once the video is black. */
const AMBIENT_COUNT_DESKTOP = 64;
const AMBIENT_COUNT_PHONE = 18;

export interface SparkStageOptions {
  reducedMotion: boolean;
  onSourceChange?: (kind: SparkSource['kind']) => void;
}

export interface SparkStageControls {
  replay(): void;
  setVideoUrl(url: string): void;
  destroy(): void;
}

/** Wordmark width in CSS px, mirroring 003's clamp() sizing and mobile rules. */
export function wordmarkWidthFor(
  viewportWidth: number,
  viewportHeight: number,
  rootFontPx = 16,
): number {
  let fontSize: number;
  if (viewportHeight <= 420) {
    fontSize = Math.max(2.5 * rootFontPx, Math.min(0.14 * viewportWidth, 8 * rootFontPx));
  } else if (viewportWidth <= 600) {
    fontSize = 0.24 * viewportWidth;
  } else {
    fontSize = Math.max(3.25 * rootFontPx, Math.min(0.175 * viewportWidth, 13 * rootFontPx));
  }
  const width = fontSize * 4.04098;
  const maxWidth = viewportWidth * (viewportWidth <= 600 ? 0.86 : 0.92);
  return Math.min(width, maxWidth);
}

function prepareWordmarkSvg(width: number, height: number): string {
  const doc = new DOMParser().parseFromString(wordmarkSvg, 'image/svg+xml');
  const svg = doc.documentElement;
  svg.querySelector('#origin-fusion')?.remove();
  svg.querySelector('#origin-outline')?.remove();
  svg.querySelector('defs')?.remove();
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('fill', '#ffffff');
  return new XMLSerializer().serializeToString(svg);
}

export function mountSparkStage(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  options: SparkStageOptions,
): SparkStageControls {
  const ctx = canvas.getContext('2d');
  let destroyed = false;
  let frame = 0;

  const dprOf = () => Math.min(2, window.devicePixelRatio || 1);

  let source: SparkSource = createProceduralSource();
  /** Phones, either way up, get the small barrel clip, fewer sparks and cheaper drawing. */
  const isPhone = () => Math.min(window.innerWidth, window.innerHeight) <= 600;
  let clip: Clip = FULL_CLIP;
  const bundled = pickBundledVideo(bundledVideos, isPhone() ? PHONE_CLIP_FILE : undefined);
  const attachVideo = (url: string, shown: Clip = FULL_CLIP) => {
    const previous = source;
    clip = shown;
    const next = createVideoSource(url, {
      clip,
      sampled: !isPhone(),
      onError: () => {
        if (source === next) {
          next.destroy();
          source = createProceduralSource();
          options.onSourceChange?.(source.kind);
        }
      },
    });
    source = next;
    previous.destroy();
    options.onSourceChange?.(source.kind);
  };
  if (bundled) attachVideo(bundled, isPhone() ? PHONE_CLIP : DESKTOP_CLIP);
  options.onSourceChange?.(source.kind);

  let stage: Stage = {
    width: 1,
    height: 1,
    wordmark: { x: 0, y: 0, width: VIEWBOX.width, height: VIEWBOX.height },
  };
  let particles: Particle[] = [];
  let targets: Target[] = [];
  let wordmarkImage: HTMLImageElement | null = null;
  let rasterToken = 0;
  let started = false;
  let time = 0;
  let lastFrame = 0;
  let crisp = 0;
  let introActive = !options.reducedMotion;
  /** Latched once the logo has formed, so a looping video never dissolves the resting logo. */
  let formed = false;
  /** Latched when the peak begins pulling, so the video looping back to 0 never releases the sparks. */
  let pullStarted = false;
  /** Latched when the sparks first emerge from the geyser and begin swirling. */
  let sparksStarted = false;
  let staggered = false;

  interface AmbientSpark {
    x: number;
    y: number;
    px: number;
    py: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    size: number;
    phase: number;
    seed: number;
    drift: number;
  }
  let ambient: AmbientSpark[] = [];
  /** 0..1 fade-in of the ambient sparks once the logo has formed. */
  let ambientLevel = 0;
  /**
   * Per-spark handoff from the fountain into the logo. Each spark keeps flying with the
   * fountain until its own depart time, then follows a cubic curve that starts exactly on
   * its fountain position with its fountain velocity and lands on its letter with zero speed.
   */
  interface Handoff {
    depart: number;
    arrive: number;
    started: boolean;
    landed: boolean;
    x0: number;
    y0: number;
    flight: number;
    departAt?: number;
    c1x: number;
    c1y: number;
    c2x: number;
    c2y: number;
  }
  const handoff = new Map<Particle, Handoff>();
  /** Video-clock time driving the handoff (falls back to stage time without video). */
  let clock = 0;

  function planHandoff() {
    handoff.clear();
    for (const f of fountain.values()) f.life = 1e6;
    particles.forEach((p, i) => {
      // Varied, non-spatial order: sparks peel away individually, not in a sweep.
      const depart = COALESCE_START + Math.pow(hash2(i, 12.7), 0.85) * DEPART_SPREAD;
      // Early leavers land early, so the letters begin to read by the middle of the resolve.
      const flight = MIN_FLIGHT + hash2(i, 15.1) * 0.4;
      handoff.set(p, {
        depart,
        arrive: depart + flight,
        flight,
        started: false,
        landed: false,
        x0: 0,
        y0: 0,
        c1x: 0,
        c1y: 0,
        c2x: 0,
        c2y: 0,
      });
    });
  }

  /**
   * A spark that has reached its own depart time leaves only while it is still rising or
   * cresting, so its flight continues the fountain arc instead of reversing a fall.
   */
  function readyToPeel(p: Particle, h: Handoff): boolean {
    if (clock < h.depart) return false;
    const scale = sourceToStage(0, 0).scale;
    const waited = clock - h.depart;
    if (p.vy <= scale * 60) return true;
    // Waited too long for a crest: leave anyway, but only if still on screen.
    const onScreen = p.x > -20 && p.x < stage.width + 20 && p.y > -20 && p.y < stage.height + 20;
    return waited > 0.3 && onScreen;
  }

  /**
   * Give a departing spark the nearest free letter spot, so it drifts into the closest
   * part of the logo rather than dashing across the frame to a far letter.
   */
  function claimNearestTarget(p: Particle, index: number) {
    // Nearest in x, but spread through the full letter height, so arriving sparks
    // fill whole letters instead of only tracing their top edge.
    const lw = stage.wordmark.width;
    let best: Particle | null = null;
    let bestD = Infinity;
    let k = 0;
    for (const q of particles) {
      k++;
      if (q === p) continue;
      const hq = handoff.get(q);
      if (!hq || hq.started) continue;
      // Each spark aims for its own spot spread across the whole wordmark, so early arrivals
      // sketch every letter, while still favouring spots on its own side to avoid long dashes.
      const aim = stage.wordmark.x + hash2(index, 21.7) * lw;
      const d =
        Math.abs(q.tx - aim) * 0.8 +
        Math.abs(q.tx - p.x) * 0.45 +
        0.1 * Math.abs(q.ty - p.y) +
        hash2(k, index * 0.37 + 3.1) * lw * 0.05;
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    if (!best) {
      // Nothing free: keep own target.
      return;
    }
    const tx = p.tx;
    const ty = p.ty;
    const cov = p.coverage;
    p.tx = best.tx;
    p.ty = best.ty;
    p.coverage = best.coverage;
    best.tx = tx;
    best.ty = ty;
    best.coverage = cov;
  }

  function releaseFromFountain(p: Particle, h: Handoff) {
    h.started = true;
    claimNearestTarget(p, particles.indexOf(p));
    h.x0 = p.x;
    h.y0 = p.y;
    const scale = sourceToStage(0, 0).scale;
    const latest = CONDENSE_DONE - 0.05;
    h.arrive = Math.min(latest, clock + Math.max(MIN_FLIGHT, h.flight));
    if (h.arrive <= clock + 0.6) h.arrive = clock + 0.6;
    const T = h.arrive - clock;
    // First control point: carry on along the current fountain velocity for a short while,
    // then let gravity bend it, exactly as the free spark would have kept arcing.
    const lead = Math.min(0.5, T * 0.32);
    let vx = p.vx;
    let vy = p.vy;
    const sp = Math.hypot(vx, vy);
    const spMax = scale * 620;
    if (sp > spMax) {
      vx *= spMax / sp;
      vy *= spMax / sp;
    }
    // Falling sparks that had to leave late continue only gently, so they don't dive away.
    if (vy > 0) vy *= 0.35;
    let c1x = p.x + (vx * T) / 3;
    let c1y = p.y + (vy * T) / 3 + (scale * 330 * lead * T) / 6;
    // Keep the continuation short so no spark shoots far off along its old heading.
    const ox = c1x - p.x;
    const oy = c1y - p.y;
    const ol = Math.hypot(ox, oy);
    const oMax = Math.max(40, stage.wordmark.width * 0.16);
    if (ol > oMax) {
      c1x = p.x + (ox * oMax) / ol;
      c1y = p.y + (oy * oMax) / ol;
    }
    h.c1x = c1x;
    h.c1y = c1y;
    // Second control point: approach the letter from above along a settling arc.
    const dx = p.tx - h.c1x;
    const dy = p.ty - h.c1y;
    const dist = Math.hypot(dx, dy) || 1;
    const back = Math.min(dist * 0.35, scale * 140);
    h.c2x = p.tx - (dx / dist) * back;
    h.c2y = p.ty - (dy / dist) * back - back * 0.35;
  }

  function stepHandoff(p: Particle, index: number, dt: number) {
    const h = handoff.get(p);
    if (!h) {
      stepFountain(p, index, dt, false);
      return;
    }
    if (h.landed) {
      p.px = p.x;
      p.py = p.y;
      p.x = p.tx;
      p.y = p.ty;
      p.vx = 0;
      p.vy = 0;
      return;
    }
    if (!h.started) {
      if (!readyToPeel(p, h)) {
        // Still flying with the fountain. Sparks that burn out or fall off screen before
        // their turn rise again from the pit, like the real geyser keeps feeding sparks.
        stepFountain(p, index, dt, true);
        return;
      }
      releaseFromFountain(p, h);
      h.departAt = clock;
    }
    const t0 = h.departAt ?? h.depart;
    const T = Math.max(0.1, h.arrive - t0);
    const u = clamp01((clock - t0) / T);
    p.px = p.x;
    p.py = p.y;
    if (u >= 1) {
      h.landed = true;
      p.x = p.tx;
      p.y = p.ty;
      p.vx = 0;
      p.vy = 0;
      return;
    }
    // Ease the parameter so the spark slows gently as it settles into the letter.
    // Front-load the flight: the spark carries its fountain momentum out and is already
    // drifting near its letter by mid-flight, then eases the last stretch into place.
    const e = 1 - Math.pow(1 - u, 2.3);
    const v = 1 - e;
    const x = v * v * v * h.x0 + 3 * v * v * e * h.c1x + 3 * v * e * e * h.c2x + e * e * e * p.tx;
    const y = v * v * v * h.y0 + 3 * v * v * e * h.c1y + 3 * v * e * e * h.c2y + e * e * e * p.ty;
    p.vx = dt > 0 ? (x - p.x) / dt : p.vx;
    p.vy = dt > 0 ? (y - p.y) / dt : p.vy;
    p.x = x;
    p.y = y;
    const f = fountain.get(p);
    if (f) f.cool = Math.min(f.cool, 0.35) * (1 - u);
    p.heat = 1 - 0.2 * u;
  }

  const ambientCount = () => (isPhone() ? AMBIENT_COUNT_PHONE : AMBIENT_COUNT_DESKTOP);

  function resetAmbient(a: AmbientSpark, initial: boolean) {
    const w = stage.width;
    const h = stage.height;
    // Most ambient sparks lift off from around the logo; the rest wander in from anywhere.
    if (Math.random() < 0.6) {
      const l = stage.wordmark;
      a.x = l.x - l.width * 0.1 + Math.random() * l.width * 1.2;
      a.y = l.y + Math.random() * l.height * 1.1;
    } else {
      a.x = Math.random() * w;
      a.y = h * (0.2 + Math.random() * 0.8);
    }
    a.px = a.x;
    a.py = a.y;
    a.vx = (Math.random() - 0.5) * 30;
    a.vy = -12 - Math.random() * 30;
    a.life = 3.5 + Math.random() * 4.5;
    a.age = initial ? Math.random() * a.life : 0;
    a.size = 0.6 + Math.random() * 0.9;
    a.phase = Math.random() * Math.PI * 2;
    a.seed = Math.random();
    a.drift = 0.5 + Math.random() * 1.2;
  }

  function stepAmbient(dt: number) {
    const want = ambientCount();
    while (ambient.length < want) {
      const a = {} as AmbientSpark;
      resetAmbient(a, ambientLevel < 0.5);
      ambient.push(a);
    }
    if (ambient.length > want) ambient.length = want;
    for (const a of ambient) {
      a.px = a.x;
      a.py = a.y;
      a.age += dt;
      if (a.age >= a.life) resetAmbient(a, false);
      // Lazy wandering: sideways sway plus a slow rise, like embers on warm air.
      a.vx +=
        (Math.sin(time * a.drift * 0.6 + a.phase) * 22 + Math.cos(time * 0.23 + a.seed * 9) * 9) *
        dt;
      a.vy += (Math.cos(time * a.drift * 0.5 + a.phase) * 10 - 7) * dt;
      const damp = Math.exp(-1.1 * dt);
      a.vx *= damp;
      a.vy *= damp;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.y < -10 || a.x < -10 || a.x > stage.width + 10) resetAmbient(a, false);
    }
  }

  /**
   * A real-looking spark: a thin, elongated motion-blurred streak along its travel,
   * bright yellow-orange at the head and cooling to deeper orange toward the tail.
   * Colours were sampled from the geyser as Chrome renders it (HLG footage tone-mapped by the browser).
   */
  /** Ready-made streaks from hot to cool, 48 by 8, so phones need no gradient per spark. */
  const STREAK = { length: 48, width: 8, shades: 6 } as const;
  let streaks: HTMLCanvasElement[] = [];
  function readyStreak(cool: number): HTMLCanvasElement | undefined {
    if (streaks.length === 0) {
      streaks = Array.from({ length: STREAK.shades }, (_, i) => {
        const sprite = document.createElement('canvas');
        sprite.width = STREAK.length;
        sprite.height = STREAK.width;
        const c = sprite.getContext('2d');
        if (!c) return sprite;
        const shade = i / (STREAK.shades - 1);
        const g = Math.round(124 - 34 * shade);
        const b = Math.round(52 - 16 * shade);
        const fill = c.createLinearGradient(0, 0, STREAK.length, 0);
        fill.addColorStop(0, 'rgba(214,64,22,0)');
        fill.addColorStop(0.45, `rgba(236,${Math.round(g * 0.7)},26,0.55)`);
        fill.addColorStop(0.85, `rgb(255,${g},${b})`);
        fill.addColorStop(1, `rgb(255,${g + 52},${b + 62})`);
        c.fillStyle = fill;
        c.beginPath();
        c.ellipse(
          STREAK.length / 2,
          STREAK.width / 2,
          STREAK.length / 2,
          STREAK.width / 2,
          0,
          0,
          7,
        );
        c.fill();
        return sprite;
      });
    }
    return streaks[Math.round(clamp01(cool) * (STREAK.shades - 1))];
  }

  function drawStreak(
    x: number,
    y: number,
    ux: number,
    uy: number,
    len: number,
    width: number,
    alpha: number,
    cool: number,
  ) {
    if (!ctx || alpha <= 0.01) return;
    const L = Math.max(len, width * 1.6);
    const tx = x - ux * L;
    const ty = y - uy * L;
    const ready = isPhone() ? readyStreak(cool) : undefined;
    if (ready) {
      const dpr = dprOf();
      const along = (L * dpr) / STREAK.length;
      const across = (width * 1.3 * dpr) / STREAK.width;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.setTransform(ux * along, uy * along, -uy * across, ux * across, tx * dpr, ty * dpr);
      ctx.drawImage(ready, 0, -STREAK.width / 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      return;
    }
    // Orange, hue ~15-18, matching the geyser sparks in the browser-rendered (tone-mapped) footage.
    const g = Math.round(124 - 34 * cool);
    const bch = Math.round(52 - 16 * cool);
    const grad = ctx.createLinearGradient(tx, ty, x, y);
    grad.addColorStop(0, 'rgba(214,64,22,0)');
    grad.addColorStop(0.45, `rgba(236,${Math.round(g * 0.7)},26,${(alpha * 0.55).toFixed(3)})`);
    grad.addColorStop(1, `rgba(255,${g},${bch},${Math.min(1, alpha).toFixed(3)})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(x, y);
    ctx.stroke();
    // Small hot head.
    ctx.fillStyle = `rgba(255,${Math.min(255, g + 52)},${bch + 62},${Math.min(1, alpha * 0.9).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, width * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAmbient() {
    if (!ctx || ambientLevel <= 0.01) return;
    const unit = Math.max(1, stage.wordmark.width / 420);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const a of ambient) {
      const u = a.age / a.life;
      const fade = Math.min(1, u / 0.18) * Math.min(1, (1 - u) / 0.35);
      const tw = 0.6 + 0.4 * Math.sin(time * (4 + a.seed * 5) + a.phase);
      const alpha = ambientLevel * fade * (0.45 + 0.5 * tw);
      if (alpha <= 0.01) continue;
      // Soft round glowing ember, no trail or streak.
      const core = unit * (0.9 + a.size * 0.7);
      const glow = core * 4.2;
      const cool = u * 0.8;
      const g = Math.round(190 - 50 * cool);
      const b = Math.round(96 - 40 * cool);
      const grad = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, glow);
      grad.addColorStop(
        0,
        `rgba(255,${Math.min(255, g + 50)},${Math.min(255, b + 70)},${Math.min(1, alpha).toFixed(3)})`,
      );
      grad.addColorStop(0.22, `rgba(255,${g},${b},${(alpha * 0.7).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(255,${Math.round(g * 0.7)},26,${(alpha * 0.22).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(214,64,22,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(a.x, a.y, glow, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Fountain sparks that match the real geyser.
   * Measured from consecutive source frames (24 fps, 720x1280): sparks leave the fire-pit
   * mouth near source (470, 690), rise at about 500 source px/s (median optical-flow speed
   * ~545 px/s), drift to the right at about 160 px/s, fan outward, slow and curve over.
   * Streaks are thin: median length ~7 source px, longer fast ones ~15-25 px.
   */
  interface FountainSpark {
    life: number;
    age: number;
    cool: number;
  }
  const fountain = new Map<Particle, FountainSpark>();

  /** Map a source-video pixel to stage coordinates, matching videoSource.drawBackdrop. */
  function sourceToStage(sx: number, sy: number): { x: number; y: number; scale: number } {
    const { width: vw, height: vh } = clip;
    sx -= clip.x;
    sy -= clip.y;
    const { width, height } = stage;
    if (width / height > (vw / vh) * 1.15) {
      const fit = (height / vh) * 1.3;
      const fw = vw * fit;
      const fh = vh * fit;
      return {
        x: width / 2 - 0.52 * fw + sx * fit,
        y: height / 2 - 0.52 * fh + sy * fit,
        scale: fit,
      };
    }
    const scale = Math.max(width / vw, height / vh);
    return {
      x: (width - vw * scale) / 2 + sx * scale,
      y: (height - vh * scale) / 2 + sy * scale,
      scale,
    };
  }

  function launchFountain(p: Particle, index: number, initialAge: number) {
    const jx = (hash2(index, 1.7) - 0.5) * 60;
    const jy = (hash2(index, 2.9) - 0.5) * 30;
    const o = sourceToStage(470 + jx, 690 + jy);
    // Launch angle from vertical, spread into a fan and biased toward the rightward lean.
    const spread = (hash2(index, 4.3) + hash2(index, 8.1) - 1) * 0.62;
    const ang = 0.2 + spread;
    const speed = o.scale * (420 + hash2(index, 5.5) * 330);
    p.x = o.x;
    p.y = o.y;
    p.px = o.x;
    p.py = o.y;
    p.vx = Math.sin(ang) * speed;
    p.vy = -Math.cos(ang) * speed;
    const f = { life: pullStarted ? 1e6 : 1.4 + hash2(index, 6.7) * 1.3, age: 0, cool: 0 };
    fountain.set(p, f);
    // Advance by the initial age so the fountain is already populated when sparks appear.
    if (initialAge > 0) {
      const steps = Math.ceil(initialAge / 0.033);
      for (let k = 0; k < steps; k++) stepFountain(p, index, initialAge / steps, false);
    }
  }

  function stepFountain(p: Particle, index: number, dt: number, recycle: boolean) {
    const f = fountain.get(p);
    if (!f) return;
    p.px = p.x;
    p.py = p.y;
    f.age += dt;
    const o = sourceToStage(0, 0);
    // Gravity slows the rise and curves the sparks over; light drag.
    p.vy += o.scale * 330 * dt;
    const drag = Math.exp(-0.25 * dt);
    p.vx *= drag;
    p.vy *= drag;
    // Gentle sideways flutter like sparks buffeted by the heat.
    p.vx += Math.sin(time * 3 + p.phase * 4) * o.scale * 60 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    f.cool = clamp01(f.age / f.life);
    p.heat = 1 - 0.5 * f.cool;
    if (
      recycle &&
      (f.age >= f.life ||
        p.y < -40 ||
        p.y > stage.height + 40 ||
        p.x < -40 ||
        p.x > stage.width + 40)
    ) {
      launchFountain(p, index, 0);
    }
  }

  function swirlParticle(p: Particle, dt: number, index: number) {
    if (!fountain.has(p)) {
      // Stagger first launches over ~0.5s, and pre-age some so the column fills quickly.
      launchFountain(p, index, hash2(index, 9.2) * 1.2);
      return;
    }
    stepFountain(p, index, dt, true);
  }
  let energy = 0.3;
  /** Stage time at which the trimmed clip reached its end; -1 while it is still playing. */
  let videoEndedAt = -1;
  /** 1 while the video is shown, easing to 0 as it fades out to black. */
  let videoFade = 1;

  const pointer: PointerState = {
    x: -1e4,
    y: -1e4,
    vx: 0,
    vy: 0,
    active: false,
    touch: false,
    burst: false,
  };

  const measure = () => {
    const rect = host.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const wordmarkWidth = wordmarkWidthFor(window.innerWidth, window.innerHeight);
    const wordmarkHeight = (wordmarkWidth * VIEWBOX.height) / VIEWBOX.width;
    // Centre in the area above the bottom padding (mirrors the dock clearance on the site).
    const bottomPad = Math.min(96, height * 0.1);
    // Small optical nudge on phones, but never far enough to clip the H.
    const mobileShift = 0;
    stage = {
      width,
      height,
      wordmark: {
        x: (width - wordmarkWidth) / 2 + mobileShift,
        y: (height - bottomPad - wordmarkHeight) / 2,
        width: wordmarkWidth,
        height: wordmarkHeight,
      },
    };
    const dpr = dprOf();
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = String(width) + 'px';
    canvas.style.height = String(height) + 'px';
  };

  const rasterize = () => {
    const token = ++rasterToken;
    const { width, height } = stage.wordmark;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const url = URL.createObjectURL(
      new Blob([prepareWordmarkSvg(w, h)], { type: 'image/svg+xml' }),
    );
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (destroyed || token !== rasterToken) return;
      wordmarkImage = image;
      const sample = document.createElement('canvas');
      sample.width = w;
      sample.height = h;
      const sctx = sample.getContext('2d', { willReadFrequently: true });
      if (!sctx) return;
      sctx.drawImage(image, 0, 0, w, h);
      const data = sctx.getImageData(0, 0, w, h).data;
      targets = sampleTargets(
        data,
        w,
        h,
        sparkStep(w, isPhone()),
        stage.wordmark.x,
        stage.wordmark.y,
      );
      if (!started) {
        started = true;
        particles = createParticles(targets, stage, introActive);
        if (introActive) for (const p of particles) p.delay = 0;
      } else {
        particles = retargetParticles(particles, targets, stage);
      }
      drawStatic();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
    };
    image.src = url;
  };

  const layout = () => {
    measure();
    rasterize();
    if (options.reducedMotion) drawStatic();
  };

  /** Burning-ember palette for the final resting HAUNGO.net logo. */
  const EMBER = {
    hot: '#fff3c4',
    gold: '#ffc23a',
    amber: '#ff9a1c',
    deep: '#ff6a0a',
  } as const;

  function emberFill(c: CanvasRenderingContext2D, w: number, h: number, t: number, sheen: boolean) {
    const g = c.createLinearGradient(0, 0, w * 0.35, h);
    g.addColorStop(0, EMBER.hot);
    g.addColorStop(0.22, EMBER.gold);
    g.addColorStop(0.55, EMBER.amber);
    g.addColorStop(0.82, EMBER.gold);
    g.addColorStop(1, EMBER.deep);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    if (!sheen) return;
    // Keep the sheen inside the letter shapes (the context is in 'source-in' here).
    const previousComposite = c.globalCompositeOperation;
    c.globalCompositeOperation = 'source-atop';
    // Molten-gold specular sheen sweeping slowly across the letters.
    const sweep = ((t * 0.12) % 1.6) - 0.3;
    const sx = sweep * w;
    const band = c.createLinearGradient(sx - w * 0.12, 0, sx + w * 0.12, h * 0.4);
    band.addColorStop(0, 'rgba(255,255,235,0)');
    band.addColorStop(0.5, 'rgba(255,250,220,0.55)');
    band.addColorStop(1, 'rgba(255,255,235,0)');
    c.fillStyle = band;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = previousComposite;
  }

  let tinted: HTMLCanvasElement | null = null;
  let tintedFor: HTMLImageElement | null = null;
  let tintedKey = '';
  function tintedWordmark(sheen = true): HTMLCanvasElement | null {
    if (!wordmarkImage) return null;
    // Refresh the sheen ~20 times a second.
    const key = sheen ? String(Math.floor(time * 20)) : 'static';
    if (tinted && tintedFor === wordmarkImage && tintedKey === key) return tinted;
    tintedKey = key;
    const tint = tinted ?? document.createElement('canvas');
    // Setting the size also clears it.
    tint.width = wordmarkImage.width;
    tint.height = wordmarkImage.height;
    const tctx = tint.getContext('2d');
    if (!tctx) return null;
    tctx.drawImage(wordmarkImage, 0, 0);
    tctx.globalCompositeOperation = 'source-in';
    emberFill(tctx, tint.width, tint.height, time, sheen);
    tinted = tint;
    tintedFor = wordmarkImage;
    return tint;
  }

  /**
   * The logo's two soft glows, blurred once and kept. Blurring them again every frame is one of the
   * slowest things a phone can be asked to draw.
   */
  let glow: HTMLCanvasElement | null = null;
  let glowFor: HTMLImageElement | null = null;
  function keptGlow(): { image: HTMLCanvasElement; room: number } | null {
    if (!wordmarkImage) return null;
    const { width, height } = stage.wordmark;
    const wide = Math.max(14, width * 0.045);
    const room = Math.ceil(wide * 2);
    if (glow && glowFor === wordmarkImage) return { image: glow, room };
    glow ??= document.createElement('canvas');
    glow.width = Math.ceil(width + room * 2);
    glow.height = Math.ceil(height + room * 2);
    // The logo goes on the left half and only its shadow on the right, which is the part to keep.
    // Safari casts no shadow from anything drawn off the canvas, or from an SVG, hence the copy.
    const copy = document.createElement('canvas');
    copy.width = wordmarkImage.width;
    copy.height = wordmarkImage.height;
    copy.getContext('2d')?.drawImage(wordmarkImage, 0, 0);
    const pair = document.createElement('canvas');
    pair.width = glow.width * 2;
    pair.height = glow.height;
    const gctx = pair.getContext('2d');
    const kept = glow.getContext('2d');
    if (!gctx || !kept) return null;
    glowFor = wordmarkImage;
    gctx.globalCompositeOperation = 'lighter';
    gctx.shadowOffsetX = glow.width;
    for (const [color, blur] of [
      ['rgba(255,130,20,0.95)', wide],
      ['rgba(255,190,60,0.8)', Math.max(6, width * 0.014)],
    ] as const) {
      gctx.shadowColor = color;
      gctx.shadowBlur = blur;
      gctx.drawImage(copy, room, room, width, height);
    }
    kept.drawImage(pair, -glow.width, 0);
    return { image: glow, room };
  }

  let layer: HTMLCanvasElement | null = null;
  function crispLayer(dpr: number): CanvasRenderingContext2D | null {
    const tint = tintedWordmark();
    if (!tint) return null;
    layer ??= document.createElement('canvas');
    const w = Math.max(1, Math.round(stage.width * dpr));
    const h = Math.max(1, Math.round(stage.height * dpr));
    if (layer.width !== w || layer.height !== h) {
      layer.width = w;
      layer.height = h;
    }
    const lctx = layer.getContext('2d');
    if (!lctx) return null;
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, stage.width, stage.height);
    const { x, y, width, height } = stage.wordmark;
    lctx.drawImage(tint, x, y, width, height);
    return lctx;
  }

  function drawBackdrop() {
    if (!ctx) return;
    const { width, height } = stage;
    ctx.globalCompositeOperation = 'source-over';
    if (source.kind === 'video' && videoFade <= 0.001) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      return;
    }
    const bg = ctx.createRadialGradient(
      width / 2,
      height * 0.45,
      0,
      width / 2,
      height * 0.45,
      Math.max(width, height) * 0.75,
    );
    bg.addColorStop(0, '#14161a');
    bg.addColorStop(0.55, '#0c0d0f');
    bg.addColorStop(1, '#08090a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    // Show the real footage at full strength; ease it back slightly only once the ember logo rests.
    const backdropAlpha = (source.kind === 'video' ? 1 - 0.3 * crisp : 0.26) * videoFade;
    if (backdropAlpha > 0.001) source.drawBackdrop(ctx, width, height, backdropAlpha);
    // Fade the finished clip (and the near-black backdrop) fully to black.
    if (source.kind === 'video' && videoFade < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - videoFade;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    if ((source.kind !== 'video' || crisp > 0.01) && videoFade > 0.001) {
      const vignette = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.25,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.8,
      );
      const edge = source.kind === 'video' ? 0.45 * crisp : 0.75;
      vignette.addColorStop(0, 'rgba(8,9,10,0)');
      vignette.addColorStop(1, 'rgba(8,9,10,' + edge.toFixed(3) + ')');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function drawStatic() {
    if (!ctx || !options.reducedMotion) return;
    const dpr = dprOf();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackdrop();
    if (wordmarkImage) {
      const { x, y, width, height } = stage.wordmark;
      // Tint the white raster to the wordmark ink.
      const tint = document.createElement('canvas');
      tint.width = wordmarkImage.width;
      tint.height = wordmarkImage.height;
      const tctx = tint.getContext('2d');
      if (tctx) {
        tctx.drawImage(wordmarkImage, 0, 0);
        tctx.globalCompositeOperation = 'source-in';
        emberFill(tctx, tint.width, tint.height, 0, true);
        ctx.save();
        ctx.shadowColor = 'rgba(255,140,30,0.85)';
        ctx.shadowBlur = Math.max(12, width * 0.035);
        ctx.drawImage(tint, x, y, width, height);
        ctx.drawImage(tint, x, y, width, height);
        ctx.restore();
        ctx.drawImage(tint, x, y, width, height);
      }
    }
  }

  const draw = () => {
    if (!ctx) return;
    const dpr = dprOf();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackdrop();

    const phone = isPhone();
    const step = sparkStep(stage.wordmark.width, phone);
    // Phones space their sparks wider without drawing each one bigger.
    const baseSize = Math.max(1.1, sparkStep(stage.wordmark.width) * 0.62);

    // Crisp wordmark fades in underneath as particles settle, keeping letterforms sharp.
    const share = settledShare(particles, 2.5);
    // Once the sparks have landed, the crisp Georgia letterforms resolve underneath them,
    // and settled particles fade into the solid ink while loose sparks keep glowing.
    // Once the sparks lock in, the smooth ember SVG takes over fully and the dots vanish.
    const crispTarget = formed
      ? 1
      : pullStarted
        ? Math.max(0, Math.min(1, (share - 0.35) / 0.6)) * 0.85
        : 0;
    crisp += (crispTarget - crisp) * (formed ? 0.16 : 0.12);
    // The crisp wordmark is drawn on its own layer; wherever a particle has been knocked
    // loose, the ink is erased so the letterform visibly dissolves into sparks there.
    if (crisp > 0.01) {
      const lctx = crispLayer(dpr);
      if (lctx && layer) {
        const erase = step * 1.35;
        lctx.globalCompositeOperation = 'destination-out';
        for (const p of particles) {
          const d = Math.hypot(p.tx - p.x, p.ty - p.y);
          if (!p.knocked || d < step * 0.9) continue;
          const a = 0.55 * Math.min(1, (d - step * 0.9) / (step * 2));
          const g = lctx.createRadialGradient(p.tx, p.ty, 0, p.tx, p.ty, erase);
          g.addColorStop(0, 'rgba(0,0,0,' + a.toFixed(3) + ')');
          g.addColorStop(0.7, 'rgba(0,0,0,' + (a * 0.85).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = g;
          lctx.beginPath();
          lctx.arc(p.tx, p.ty, erase, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.globalCompositeOperation = 'source-over';
        // Warm radiant ember glow around the golden logo.
        const pulse = 0.85 + 0.15 * Math.sin(time * 1.7);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = crisp * 0.9 * pulse;
        const kept = phone ? keptGlow() : null;
        if (kept) {
          ctx.drawImage(kept.image, stage.wordmark.x - kept.room, stage.wordmark.y - kept.room);
        } else {
          ctx.shadowColor = 'rgba(255,130,20,0.95)';
          ctx.shadowBlur = Math.max(14, stage.wordmark.width * 0.045) * pulse;
        }
        ctx.drawImage(layer, 0, 0, stage.width, stage.height);
        if (!kept) {
          ctx.shadowColor = 'rgba(255,190,60,0.8)';
          ctx.shadowBlur = Math.max(6, stage.wordmark.width * 0.014);
        }
        ctx.drawImage(layer, 0, 0, stage.width, stage.height);
        ctx.restore();
        ctx.globalAlpha = crisp;
        ctx.drawImage(layer, 0, 0, stage.width, stage.height);
        ctx.globalAlpha = 1;
      }
    }

    // Before the sparks emerge the real video plays untouched: no overlay sparks at all.
    const beforePeak = !formed && !sparksStarted;
    const swirling = sparksStarted && !pullStarted && !formed;
    const condensing = sparksStarted && crisp < 0.92 && !(formed && crisp >= 0.92);
    const coalescing = pullStarted && !formed;
    ctx.globalCompositeOperation =
      beforePeak || formed ? 'lighter' : condensing ? 'lighter' : 'lighter';
    const emberPhase = swirling || coalescing;
    if (emberPhase) ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      if (beforePeak) break;
      const heat = p.heat;
      const tw = twinkle(p, time);

      if (emberPhase) {
        // During the fountain only a share of the sparks is visible, so the real geyser stays readable.
        // Hidden sparks fade in over the first part of coalescing instead of popping in.
        let vis = 1;
        if (p.seed > SWIRL_VISIBLE_SHARE) {
          if (swirling) continue;
          const hh = handoff.get(p);
          if (hh?.landed) {
            // Sparks that have arrived light up their letter spot, so the wordmark reads early.
            vis = 0.9;
          } else if (hh?.started) {
            // Sparks in flight fade in gently as they curve toward the letters,
            // and glow fully once they are closing in on their letter spot.
            const t0 = hh.departAt ?? hh.depart;
            const u = clamp01((clock - t0) / Math.max(0.1, hh.arrive - t0));
            const close =
              1 - clamp01(Math.hypot(p.tx - p.x, p.ty - p.y) / (stage.wordmark.width * 0.07));
            vis = Math.max(0.35 + 0.55 * u, 0.35 + 0.6 * close);
          } else {
            // Sparks still in the fountain stay close to the fountain density.
            vis = 0.34 + 0.2 * clamp01((clock - COALESCE_START) / 2.5);
          }
          if (vis <= 0.01) continue;
        }
        const f = fountain.get(p);
        const dx = p.x - p.px;
        const dy = p.y - p.py;
        const travel = Math.hypot(dx, dy);
        let ux = 0;
        let uy = -1;
        if (travel > 0.05) {
          ux = dx / travel;
          uy = dy / travel;
        } else {
          const sp = Math.hypot(p.vx, p.vy);
          if (sp > 1) {
            ux = p.vx / sp;
            uy = p.vy / sp;
          }
        }
        const speed = Math.hypot(p.vx, p.vy);
        const scale = sourceToStage(0, 0).scale;
        const width = scale * (1.3 + p.seed * 1.1);
        // Streak length follows speed, like motion blur: ~1/45 s of travel.
        let len = Math.max(scale * 6, Math.min(scale * 30, speed * 0.03)) * (0.75 + p.seed2 * 0.5);
        if (coalescing) {
          len = Math.max(scale * 6, Math.min(scale * 26, speed * 0.028)) * (0.75 + p.seed2 * 0.5);
          // Sparks shorten into soft embers as they curve into their place in the letters.
          const h = handoff.get(p);
          if (h?.landed) len = width * 1.6;
          else if (h?.started) {
            const t0 = h.departAt ?? h.depart;
            const u = clamp01((clock - t0) / Math.max(0.1, h.arrive - t0));
            const shorten = 1 - 0.85 * u * u * (3 - 2 * u);
            len = width * 1.6 + (len - width * 1.6) * shorten;
          }
        }
        const settled = coalescing && Math.hypot(p.tx - p.x, p.ty - p.y) < 2.5;
        const settleFade = settled ? Math.pow(1 - crisp, 2) : 1;
        const cool = f ? f.cool : 0.3;
        const lifeFade =
          swirling && f ? Math.min(1, f.age / 0.08) * Math.min(1, (f.life - f.age) / 0.3 + 0.2) : 1;
        const flicker = 0.82 + 0.18 * Math.sin(time * (9 + p.seed2 * 5) + p.phase);
        let alpha =
          (0.85 + 0.15 * flicker) * vis * settleFade * Math.max(0, lifeFade) * (1 - 0.35 * cool);
        if (coalescing) {
          // Sparks that have reached their letter glow hotter, so the wordmark reads
          // through the geyser while the rest are still arcing in.
          const h = handoff.get(p);
          if (h?.started) {
            const close =
              1 - clamp01(Math.hypot(p.tx - p.x, p.ty - p.y) / (stage.wordmark.width * 0.05));
            alpha = Math.min(1, alpha * (1 + 0.35 * close));
            if (close > 0.5) len = Math.min(len, width * 1.8);
          } else {
            alpha *= 0.8;
          }
        }
        drawStreak(p.x, p.y, ux, uy, settled ? width * 1.6 : len, width, alpha, cool);
        continue;
      }

      // Hidden under the finished letters, so there is nothing to see.
      if (phone && formed && crisp > 0.98 && !p.knocked && p.fizzle <= 0) continue;

      const s = source.sample(p.x / stage.width, p.y / stage.height);
      const waiting = p.age < p.delay;
      const tintMix = Math.min(1, heat * 1.3 + (p.fizzle > 0 ? 0.6 : 0));
      const boost = 0.55 + s.lum * 0.9;
      const warm = tintMix * 0.45;
      const r = 255 * (1 - warm) + Math.min(255, s.r * boost + 40) * warm;
      const g = (186 + 30 * tw) * (1 - warm) + Math.min(255, s.g * boost + 30) * warm;
      const b = (52 + 50 * tw) * (1 - warm) + Math.min(255, s.b * boost + 30) * warm;
      const dx = p.x - p.px;
      const dy = p.y - p.py;
      const travel = Math.hypot(dx, dy);
      const glow = waiting ? 0.35 + tw * 0.5 : 0.0;

      if (!formed && travel > 0.6 && (heat > 0.05 || waiting)) {
        const len = Math.min(travel, 26);
        const ux = dx / travel;
        const uy = dy / travel;
        ctx.strokeStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.18 + heat * 0.45 + glow * 0.3})`;
        ctx.lineWidth = baseSize * p.size * (0.5 + heat * 0.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - ux * len, p.y - uy * len);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      if (formed && p.knocked) {
        // Hover toy: knocked-loose sparks are soft, separate orange-gold round embers.
        // Kept dim and moderately sized so overlapping embers never blow out to white,
        // and the letter underneath stays readable.
        const loose = clamp01(Math.hypot(p.tx - p.x, p.ty - p.y) / (step * 1.5));
        const a = (0.42 + 0.18 * tw) * loose;
        if (a > 0.01) {
          const core = baseSize * p.size * 0.55;
          const radius = core * 3.4;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
          grad.addColorStop(0, 'rgba(255,214,140,' + a.toFixed(3) + ')');
          grad.addColorStop(0.25, 'rgba(255,168,64,' + (a * 0.7).toFixed(3) + ')');
          grad.addColorStop(0.6, 'rgba(240,110,28,' + (a * 0.22).toFixed(3) + ')');
          grad.addColorStop(1, 'rgba(214,64,22,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      const halo = heat * 0.9 + glow + (p.fizzle > 0 ? 0.5 : 0) + tw * 0.08 * (0.4 + s.lum);
      if (halo > 0.05) {
        const radius = baseSize * p.size * (2.2 + halo * 3.5);
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
        grad.addColorStop(0, `rgba(${r | 0},${g | 0},${b | 0},${Math.min(0.55, halo * 0.5)})`);
        grad.addColorStop(1, `rgba(${r | 0},${g | 0},${b | 0},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      const flicker = 0.86 + 0.14 * Math.sin(time * 7 + p.phase);
      const home = Math.hypot(p.tx - p.x, p.ty - p.y) < 2.5 && !waiting;
      const settledFade = home && p.fizzle <= 0 && !p.knocked ? Math.pow(1 - crisp, 2) : 1;
      const shimmer = home ? 0.82 + 0.18 * tw : 1;
      const alpha =
        (waiting
          ? 0.45 + tw * 0.55
          : Math.min(1, 0.62 + p.coverage * 0.38) * flicker + heat * 0.3) *
        settledFade *
        shimmer;
      const size = baseSize * p.size * (waiting ? 0.7 + tw * 0.6 : 1 + heat * 0.5);
      if (alpha > 0.01) {
        ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${Math.min(1, alpha)})`;
        // Round cores for any spark knocked loose by the hover toy.
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, size * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    if (formed) drawAmbient();
  };

  /** Materialize the sparks out of the bright geyser in the upper-centre of the footage. */
  function spawnInGeyser() {
    const video = source.kind === 'video';
    const cx = stage.width / 2;
    const cy = video ? stage.height * 0.34 : stage.height * 0.5;
    const rx = video ? Math.min(stage.width * 0.46, stage.height * 0.34) : stage.width * 0.4;
    const ry = video ? stage.height * 0.32 : stage.height * 0.4;
    particles.forEach((p, i) => {
      const a = hash2(i, p.seed) * Math.PI * 2;
      const rr = Math.sqrt(hash2(i, p.seed2));
      p.x = cx + Math.cos(a) * rx * rr;
      p.y = cy + Math.sin(a) * ry * rr;
      p.px = p.x;
      p.py = p.y;
      p.vx = (p.seed - 0.5) * 80;
      p.vy = -30 - p.seed2 * 60;
      p.age = 0;
      p.delay = 0;
      p.heat = 1;
      p.fizzle = 0;
      p.knocked = false;
    });
  }

  const tick = (now: number) => {
    frame = 0;
    if (destroyed) return;
    const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 60;
    lastFrame = now;
    time += dt;
    source.update(time);

    const videoTime = source.kind === 'video' && source.currentTime ? source.currentTime() : -1;
    clock = videoTime >= 0 ? videoTime : time + VIDEO_TRIM_START;
    const videoEl = (source as SparkSource & { video?: HTMLVideoElement }).video;
    if (videoEl && videoEndedAt < 0 && (videoEl.ended || videoTime >= VIDEO_TRIM_END - 0.02)) {
      videoEndedAt = time;
      videoEl.pause();
    }
    if (videoEndedAt >= 0) {
      const f = clamp01((time - videoEndedAt) / VIDEO_FADE_SECONDS);
      videoFade = 1 - f * f * (3 - 2 * f);
    }

    let gathering = false;
    if (!formed) {
      if (videoTime >= 0) {
        energy = videoEnergy(videoTime);
        if (videoTime >= SPARKS_APPEAR && !sparksStarted) {
          sparksStarted = true;
          fountain.clear();
          particles.forEach((p, i) => {
            launchFountain(p, i, hash2(i, 9.2) * 1.2);
          });
        }
        if (videoTime >= COALESCE_START && sparksStarted && !pullStarted) {
          pullStarted = true;
          planHandoff();
        }
        gathering = !pullStarted;
        // Stagger the pull: left-to-right sweep across the wordmark during the peak.
        if (!gathering && introActive && !staggered) {
          staggered = true;
          for (const p of particles) {
            if (p.delay === 0) {
              const u = (p.tx - stage.wordmark.x) / Math.max(1, stage.wordmark.width);
              p.delay = p.age + u * 0.9 + p.seed * 0.5;
            }
          }
        }
      } else {
        // Procedural fallback: gather briefly, then pull in.
        gathering = time < 2.2;
        if (!sparksStarted) {
          sparksStarted = true;
          spawnInGeyser();
        }
        if (time >= COALESCE_START - VIDEO_TRIM_START && !pullStarted) {
          pullStarted = true;
          planHandoff();
        }
        energy = 0.5;
      }
    }

    // Lock everything in on the video beat as the geyser sparkles down.
    if (introActive && pullStarted && videoTime >= CONDENSE_DONE) {
      for (const p of particles) {
        p.x = p.tx;
        p.y = p.ty;
        p.px = p.tx;
        p.py = p.ty;
        p.vx = 0;
        p.vy = 0;
        p.delay = 0;
      }
    }

    // Form on the video beat, identically on desktop and phone.
    const beatDone = videoTime >= 0 ? videoTime >= CONDENSE_DONE : true;
    if (
      introActive &&
      !gathering &&
      pullStarted &&
      time > 0.5 &&
      beatDone &&
      (videoTime >= 0 || settledShare(particles, 2) > 0.97)
    ) {
      introActive = false;
      formed = true;
    }

    if (formed) {
      ambientLevel = Math.min(1, ambientLevel + dt / 1.2);
      stepAmbient(dt);
    }

    pointer.vx *= Math.exp(-dt / 0.1);
    pointer.vy *= Math.exp(-dt / 0.1);
    const context = {
      time,
      stage,
      pointer,
      wordmarkWidth: stage.wordmark.width,
      intro: introActive,
      gather: gathering,
      energy,
      // Coalescing is paced by the video clock: a gentle pull at first so sparks keep
      // arcing, tightening toward the lock-in beat, the same on desktop and phone.
      pull:
        pullStarted && !formed
          ? videoTime >= 0
            ? 0.3 +
              3.2 *
                Math.pow(
                  clamp01((videoTime - COALESCE_START) / (CONDENSE_DONE - COALESCE_START)),
                  2,
                )
            : 2.6
          : 1,
    };
    const swirlingNow = sparksStarted && !pullStarted && !formed;
    const resolvingNow = pullStarted && !formed && introActive;
    if (swirlingNow) {
      particles.forEach((p, i) => {
        swirlParticle(p, dt, i);
      });
      pointer.burst = false;
    } else if (resolvingNow && handoff.size === particles.length) {
      // Staggered, curved handoff: each spark leaves on its own schedule.
      particles.forEach((p, i) => {
        stepHandoff(p, i, dt);
      });
      pointer.burst = false;
    } else {
      for (const p of particles) stepParticle(p, dt, context);
      pointer.burst = false;
    }
    host.dataset.formation = formed
      ? 'formed'
      : !sparksStarted
        ? 'video'
        : swirlingNow
          ? 'swirl'
          : 'pulling';
    draw();
    host.dataset.videoTime = videoTime.toFixed(2);
    host.dataset.videoFade = videoFade.toFixed(2);
    host.dataset.settled = meanError(particles) < 1.5 ? 'true' : 'false';
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (frame || destroyed || options.reducedMotion) return;
    lastFrame = 0;
    frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  // Pointer handling.
  let lastPointer: { x: number; y: number } | null = null;
  const localPoint = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const isTouch = (event: PointerEvent) =>
    event.pointerType === 'touch' ||
    event.pointerType === 'pen' ||
    window.matchMedia('(pointer: coarse)').matches;

  const onPointerMove = (event: PointerEvent) => {
    const pt = localPoint(event);
    pointer.touch = isTouch(event);
    if (lastPointer) {
      pointer.vx = Math.max(-60, Math.min(60, (pt.x - lastPointer.x) * 0.6 + pointer.vx * 0.4));
      pointer.vy = Math.max(-60, Math.min(60, (pt.y - lastPointer.y) * 0.6 + pointer.vy * 0.4));
    }
    lastPointer = pt;
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.active = true;
  };
  const onPointerDown = (event: PointerEvent) => {
    const pt = localPoint(event);
    pointer.touch = isTouch(event);
    pointer.x = pt.x;
    pointer.y = pt.y;
    lastPointer = pt;
    pointer.active = true;
    pointer.burst = true;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (isTouch(event)) {
      pointer.active = false;
      lastPointer = null;
    }
  };
  const onPointerLeave = () => {
    pointer.active = false;
    lastPointer = null;
  };

  if (!options.reducedMotion) {
    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerdown', onPointerDown);
    host.addEventListener('pointerup', onPointerUp);
    host.addEventListener('pointercancel', onPointerUp);
    host.addEventListener('pointerleave', onPointerLeave);
  }

  const onVisibility = () => {
    if (document.hidden) stop();
    else start();
  };
  document.addEventListener('visibilitychange', onVisibility);

  let resizeTimer = 0;
  const observer = new ResizeObserver(() => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layout, 60);
  });
  observer.observe(host);

  if (options.reducedMotion) {
    // Still draw the procedural/video atmosphere once, statically.
    source.update(2.5);
  }
  layout();
  start();

  return {
    replay() {
      if (options.reducedMotion) return;
      time = 0;
      videoEndedAt = -1;
      videoFade = 1;
      introActive = true;
      formed = false;
      pullStarted = false;
      sparksStarted = false;
      ambient = [];
      ambientLevel = 0;
      staggered = false;
      handoff.clear();
      crisp = 0;
      particles = createParticles(targets, stage, true);
      for (const p of particles) p.delay = 0;
      source.restart?.();
    },
    setVideoUrl(url) {
      attachVideo(url);
      if (options.reducedMotion) {
        source.update(0);
        drawStatic();
      }
    },
    destroy() {
      destroyed = true;
      stop();
      rasterToken++;
      window.clearTimeout(resizeTimer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerdown', onPointerDown);
      host.removeEventListener('pointerup', onPointerUp);
      host.removeEventListener('pointercancel', onPointerUp);
      host.removeEventListener('pointerleave', onPointerLeave);
      source.destroy();
    },
  };
}
