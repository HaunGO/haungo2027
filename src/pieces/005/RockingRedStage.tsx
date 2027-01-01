import { useEffect, useMemo, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvgRaw from './assets/wordmark-letters.svg?raw';
import videoSrc from './assets/rocking-red.mp4';
import {
  clamp01,
  gripAngle,
  LEVEL,
  sampleRockingState,
  staggeredPeel,
  stepRock,
  VIDEO_SOURCE_DURATION,
  VIDEO_TRIM_START,
} from './rockingPhysics';
import { createSwoops, renderSwoops } from './swoops';
import styles from './rockingRed.css?inline';

const LETTER_ORDER = ['H', 'A', 'U', 'N', 'G', 'O', 'dot', 'n', 'e', 't'] as const;

/** Gold underplate: a hair larger than the letters, slipping out behind them as the mark swings. */
const GOLD_SCALE = 1.007;
const GOLD_X = 0.45;
const GOLD_Y = 0.75;
const GOLD_SLIP = 8;

/** Sideways roll per radian of tilt, as a rocker rolls along the floor. Phones have no room for it. */
const ROLL_PX = 160;
const ROLL_MIN_WIDTH = 600;

/** How far a hand can tilt the mark, and where a hard throw starts to push back, in radians. */
const TILT = { reach: 0.21, limit: 0.26 };
const TILT_NARROW = { reach: 0.14, limit: 0.16 };

/**
 * The instructions arch the way the top of the mark swings. The ends tilt as far as the mark does
 * on a hard throw, so each arrow points along the swing.
 */
const HINT_TILT = 18;
const HINT_RADIUS = 712;

function hintPoint(deg: number, lift = 0): string {
  const a = (deg * Math.PI) / 180;
  const r = HINT_RADIUS + lift;
  return `${(230 + r * Math.sin(a)).toFixed(1)} ${(738 - r * Math.cos(a)).toFixed(1)}`;
}

const HINT_CURVE = `M ${hintPoint(-HINT_TILT)} A ${HINT_RADIUS} ${HINT_RADIUS} 0 0 1 ${hintPoint(HINT_TILT)}`;

/** An arrow along the curve toward `side`, raised to the middle of the lettering. */
function hintArrow(side: -1 | 1): string {
  const r = HINT_RADIUS + 6;
  const tip = hintPoint(side * HINT_TILT, 6);
  const barb = side * (HINT_TILT - 0.7);
  return `M ${hintPoint(side * 12.2, 6)} A ${r} ${r} 0 0 ${side < 0 ? 0 : 1} ${tip} M ${hintPoint(barb, 12)} L ${tip} L ${hintPoint(barb, 0)}`;
}

function placeGold(gold: SVGGElement, slip = 0): void {
  gold.style.transform = `translate(${(GOLD_X + slip).toFixed(2)}px, ${GOLD_Y}px) scale(${GOLD_SCALE})`;
}

/** Initial rocking-arc entry offsets per letter for natural staggered Act 3 resolve. */
const LETTER_ARC_OFFSETS: readonly { x: number; y: number; rot: number }[] = [
  { x: -130, y: 68, rot: -18 }, // H
  { x: -94, y: -56, rot: -12 }, // A
  { x: -46, y: 74, rot: -9 }, // U
  { x: 18, y: -68, rot: 7 }, // N
  { x: 78, y: 64, rot: 12 }, // G
  { x: 142, y: -58, rot: 18 }, // O
  { x: 52, y: 82, rot: -14 }, // .
  { x: 88, y: 62, rot: 10 }, // n
  { x: 120, y: -44, rot: 15 }, // e
  { x: 154, y: 54, rot: 19 }, // t
];

function injectLogoGradient(svg: SVGSVGElement): void {
  const ns = 'http://www.w3.org/2000/svg';
  let defs = svg.querySelector('defs');
  if (!defs) {
    defs = document.createElementNS(ns, 'defs');
    svg.prepend(defs);
  }
  if (defs.querySelector('#rocking-red-logo-fill')) return;

  const grad = document.createElementNS(ns, 'linearGradient');
  grad.setAttribute('id', 'rocking-red-logo-fill');
  // One gradient field for the whole wordmark (viewBox 0 0 435 × 183), not per-letter boxes.
  grad.setAttribute('gradientUnits', 'userSpaceOnUse');
  grad.setAttribute('x1', '0');
  grad.setAttribute('y1', '0');
  grad.setAttribute('x2', '52');
  grad.setAttribute('y2', '183');

  const stops: [string, string][] = [
    ['0%', '#f4e4ce'],
    ['22%', '#e27d62'],
    ['54%', '#c63b42'],
    ['86%', '#92262e'],
    ['100%', '#6c1b23'],
  ];
  for (const [offset, color] of stops) {
    const stop = document.createElementNS(ns, 'stop');
    stop.setAttribute('offset', offset);
    stop.setAttribute('stop-color', color);
    grad.appendChild(stop);
  }
  defs.appendChild(grad);
}

/**
 * 005 Rocking Red stage:
 * - Real bentwood rocking video synced to measured damped-pendulum physics
 * - Canvas 2D calligraphic swoops, each one closed tapered shape
 * - Official Georgia HAUNGO.net SVG logo with staggered peel-in & a grab, drag, let go rock
 */
export function RockingRedStage({ reducedMotion }: { reducedMotion: boolean }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoLayerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoHostRef = useRef<HTMLDivElement>(null);
  const lettersRef = useRef<SVGPathElement[]>([]);

  const [settled, setSettled] = useState(reducedMotion);
  const [logoReady, setLogoReady] = useState(false);

  const swoops = useMemo(() => createSwoops(), []);

  // Inject the official Georgia HAUNGO.net SVG wordmark once
  useEffect(() => {
    const host = logoHostRef.current;
    if (!host) return;
    host.innerHTML = markSvgRaw;
    const svg = host.querySelector('svg');
    if (!svg) return;

    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('rr-mark-svg');
    injectLogoGradient(svg);

    const outline = svg.querySelector<SVGGElement>('#origin-outline');
    const wordmark = svg.querySelector('#origin-wordmark');
    if (outline && wordmark?.parentNode) {
      wordmark.parentNode.insertBefore(outline, wordmark);
      outline.classList.add('rr-mark-outline');
      outline.removeAttribute('opacity');
      const outlinePath = outline.querySelector('#origin-outline-path');
      outlinePath?.classList.add('rr-mark-outline-path');
    }

    const nodes = LETTER_ORDER.map((id) => {
      const el = svg.querySelector<SVGPathElement>(`.origin-letter[data-letter="${id}"]`);
      if (!el) throw new Error(`Missing HAUNGO.net letter path: ${id}`);
      return el;
    });
    lettersRef.current = nodes;
    setLogoReady(true);
  }, []);

  useGSAP(
    () => {
      const scene = sceneRef.current;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const logoHost = logoHostRef.current;
      const letters = lettersRef.current;
      if (!scene || !canvas || !logoHost || !logoReady || letters.length === 0) {
        return;
      }

      gsap.set(letters, {
        transformOrigin: '50% 50%',
        transformBox: 'fill-box',
      });

      const outlineGroup = logoHost.querySelector<SVGGElement>('#origin-outline');

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1 });
        gsap.set(logoHost, { opacity: 1, x: 0, rotation: 0 });
        if (outlineGroup) {
          outlineGroup.style.opacity = '1';
          placeGold(outlineGroup);
        }
        if (video) {
          video.pause();
        }
        if (videoLayerRef.current) {
          videoLayerRef.current.style.opacity = '0';
        }
        setSettled(true);
      }

      const videoLayer = videoLayerRef.current;

      // Resize canvas to crisp devicePixelRatio
      const ctx = canvas.getContext('2d');
      let viewW = scene.clientWidth || window.innerWidth;
      let viewH = scene.clientHeight || window.innerHeight;
      const syncCanvasSize = () => {
        viewW = scene.clientWidth || window.innerWidth;
        viewH = scene.clientHeight || window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(viewW * dpr));
        canvas.height = Math.max(1, Math.floor(viewH * dpr));
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      syncCanvasSize();
      const resizeObserver = new ResizeObserver(syncCanvasSize);
      resizeObserver.observe(scene);

      // Playback & physics state
      let syntheticTime = VIDEO_TRIM_START;
      let videoStarted = false;
      let videoEnded = false;
      let hasSettled = reducedMotion;
      let lastFrameMs = performance.now();
      // Grab the mark and it follows the hand; let go and it keeps the hand's speed.
      let rock = LEVEL;
      let across: number | null = null;
      let lastGrip: number | null = null;

      const follow = (e: PointerEvent) => {
        const rect = scene.getBoundingClientRect();
        across = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      };
      const onPointerDown = (e: PointerEvent) => {
        if (!hasSettled || !e.isPrimary || e.button !== 0) return;
        scene.setPointerCapture(e.pointerId);
        lastGrip = null;
        follow(e);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (across !== null && e.isPrimary) follow(e);
      };
      const letGo = (e: PointerEvent) => {
        if (across === null || !e.isPrimary) return;
        across = null;
      };

      if (!reducedMotion) {
        scene.addEventListener('pointerdown', onPointerDown);
        scene.addEventListener('pointermove', onPointerMove);
        scene.addEventListener('pointerup', letGo);
        scene.addEventListener('pointercancel', letGo);
      }

      const onVideoEnded = () => {
        videoEnded = true;
      };
      const onVideoPlaying = () => {
        videoStarted = true;
      };

      if (!reducedMotion) {
        if (videoLayer) {
          videoLayer.style.opacity = '0';
        }

        if (video) {
          video.addEventListener('ended', onVideoEnded);
          video.addEventListener('playing', onVideoPlaying);
          video.currentTime = VIDEO_TRIM_START;
          void video.play().catch(() => {
            // Autoplay blocked fallback: synthetic clock drives the exact choreography cleanly
          });
        }
      }

      // Unified requestAnimationFrame loop syncing video, swoops, and logo
      let swoopsVisible = false;
      let lettersHome = false;
      let rafId = 0;
      const tick = (nowMs: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
        lastFrameMs = nowMs;

        // File playback time (seconds into rocking-red.mp4); choreography uses trimmed experience time.
        let fileTime: number;
        if (reducedMotion) {
          fileTime = VIDEO_SOURCE_DURATION;
        } else if (
          video &&
          videoStarted &&
          !video.paused &&
          !videoEnded &&
          !Number.isNaN(video.currentTime)
        ) {
          fileTime = Math.max(VIDEO_TRIM_START, video.currentTime);
          syntheticTime = fileTime;
        } else if (video && videoEnded) {
          syntheticTime = Math.min(VIDEO_SOURCE_DURATION + 2, syntheticTime + dt);
          fileTime = VIDEO_SOURCE_DURATION;
        } else {
          syntheticTime = Math.min(VIDEO_SOURCE_DURATION, syntheticTime + dt);
          fileTime = Math.max(VIDEO_TRIM_START, syntheticTime);
        }

        const sample = sampleRockingState(fileTime);

        if (!hasSettled && sample.act === 'rest') {
          hasSettled = true;
          setSettled(true);
        }

        // The only motion on the finished mark: everything below follows this one angle
        const { reach, limit } = viewW < ROLL_MIN_WIDTH ? TILT_NARROW : TILT;
        const grip = across === null ? null : gripAngle(across, reach);
        const handSpeed = grip === null || lastGrip === null ? 0 : (grip - lastGrip) / dt;
        rock = stepRock(
          rock,
          dt,
          grip === null ? null : { angle: grip, velocity: handSpeed },
          limit,
        );
        lastGrip = grip;

        // 1. Footage layer: black open, fade in with playback, fade to black as letters resolve
        if (videoLayer) {
          videoLayer.style.opacity = sample.videoOpacity.toFixed(4);
        }

        // 2. Swoops: written over the chair, lifted away as the letters arrive, then nothing to draw
        if (ctx) {
          if (swoopsVisible) ctx.clearRect(0, 0, viewW, viewH);
          swoopsVisible = !reducedMotion && renderSwoops(ctx, viewW, viewH, swoops, sample);
        }

        // 3. Staggered peel-in & gentle rocking for the official HAUNGO.net SVG logo
        logoHost.style.opacity = sample.logoOpacity > 0.005 ? '1' : '0';
        const hostShiftX =
          rock.angle * Math.min(ROLL_PX, Math.max(0, viewW - ROLL_MIN_WIDTH) * 0.4);
        logoHost.style.transform = `translate3d(${hostShiftX.toFixed(2)}px, 0, 0) rotate(${rock.angle.toFixed(5)}rad)`;

        // Letters hold still once home, so the mark's glow is not repainted while it rests
        for (const [i, el] of lettersHome ? [] : letters.entries()) {
          const peel = staggeredPeel(sample.resolveProgress, i, letters.length, 0.42);
          const off = LETTER_ARC_OFFSETS[i] ?? { x: 0, y: 0, rot: 0 };
          const rem = 1 - peel;

          const rockCarry = rem * sample.angleDeg * 1.4;
          const x = off.x * rem * rem + Math.sin(rem * Math.PI) * (i % 2 === 0 ? -18 : 18);
          const y = off.y * rem * rem - Math.sin(rem * Math.PI) * 26;
          const rot = off.rot * rem + rockCarry;
          const scale = 0.72 + 0.28 * peel;
          const op = clamp01(peel * 1.25);

          gsap.set(el, { x, y, rotation: rot, scale, opacity: op });
        }

        lettersHome = sample.resolveProgress >= 1;

        if (outlineGroup) {
          const outlineReveal = clamp01((sample.resolveProgress - 0.28) / 0.55);
          outlineGroup.style.opacity = outlineReveal.toFixed(4);

          placeGold(outlineGroup, -rock.velocity * GOLD_SLIP);
        }

        // Reduced motion needs only this one frame
        if (!reducedMotion) rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        scene.removeEventListener('pointerdown', onPointerDown);
        scene.removeEventListener('pointermove', onPointerMove);
        scene.removeEventListener('pointerup', letGo);
        scene.removeEventListener('pointercancel', letGo);
        if (video) {
          video.removeEventListener('ended', onVideoEnded);
          video.removeEventListener('playing', onVideoPlaying);
          video.pause();
        }
      };
    },
    { scope: sceneRef, dependencies: [logoReady, reducedMotion, swoops] },
  );

  return (
    <div
      ref={sceneRef}
      className="rr-scene"
      data-settled={settled ? 'true' : 'false'}
      data-rockable={settled && !reducedMotion ? 'true' : 'false'}
    >
      <style>{styles}</style>

      <div ref={videoLayerRef} className="rr-video-layer" aria-hidden="true">
        <video
          ref={videoRef}
          className="rr-video"
          src={videoSrc}
          muted
          playsInline
          autoPlay={!reducedMotion}
          preload="auto"
        />
        <div className="rr-vignette" />
      </div>

      <canvas ref={canvasRef} className="rr-swoop-canvas" aria-hidden="true" />

      <div className="rr-logo-stage">
        <div
          ref={logoHostRef}
          className="rr-mark-host"
          role="img"
          aria-label="HaunGo.net"
          style={{ opacity: reducedMotion ? 1 : 0 }}
        />
      </div>

      <svg
        className="rr-hint"
        viewBox="0 0 460 72"
        role="img"
        aria-label="Drag side to side, then let go"
        data-visible={settled && !reducedMotion ? 'true' : 'false'}
      >
        <path id="rr-hint-curve" d={HINT_CURVE} fill="none" />
        <text>
          <textPath href="#rr-hint-curve" startOffset="50%">
            Drag side to side, then let go
          </textPath>
        </text>
        <path className="rr-hint-arrow" d={hintArrow(-1)} />
        <path className="rr-hint-arrow" d={hintArrow(1)} />
      </svg>
    </div>
  );
}
