import { useEffect, useMemo, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvgRaw from './assets/lockup-letters.svg?raw';
import videoSrc from './assets/rocking-red.mp4';
import {
  createBrushRibbons,
  type LiveStroke,
  renderBrushLayer,
} from './brushSwirls';
import {
  ACT_TIMING,
  clamp01,
  createPendulumState,
  type PendulumState,
  ROCKING_PALETTE,
  sampleRockingState,
  staggeredPeel,
  stepPendulum,
  VIDEO_DURATION,
} from './rockingPhysics';
import { buildMathGeometry } from './swirlGeometry';
import styles from './rockingRed.css?inline';

const LETTER_ORDER = ['H', 'A', 'U', 'N', 'G', 'O', 'dot', 'n', 'e', 't'] as const;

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

const LIVE_COLORS = [
  ROCKING_PALETTE.crimsonVivid,
  ROCKING_PALETTE.honeyWood,
  ROCKING_PALETTE.crimsonMid,
  ROCKING_PALETTE.creamHighlight,
] as const;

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
  grad.setAttribute('x1', '0%');
  grad.setAttribute('y1', '0%');
  grad.setAttribute('x2', '12%');
  grad.setAttribute('y2', '100%');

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
 * - GSAP-animated SVG mathematical geometry (Euler clothoid, golden spirals, epitrochoid)
 * - Canvas 2D multi-filament dry-brush calligraphic swirls
 * - Official Georgia HAUNGO.net SVG logo with staggered peel-in & interactive pendulum rest
 */
export function RockingRedStage({ reducedMotion }: { reducedMotion: boolean }) {
  const worldRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mathSvgRef = useRef<SVGSVGElement>(null);
  const mathRigRef = useRef<SVGGElement>(null);
  const contactDotRef = useRef<SVGCircleElement>(null);
  const tangentLineRef = useRef<SVGLineElement>(null);
  const pulseRingRef = useRef<SVGCircleElement>(null);
  const logoHostRef = useRef<HTMLDivElement>(null);
  const lettersRef = useRef<SVGPathElement[]>([]);

  const [settled, setSettled] = useState(reducedMotion);
  const [logoReady, setLogoReady] = useState(false);

  const mathSpec = useMemo(() => buildMathGeometry(), []);
  const ribbons = useMemo(() => createBrushRibbons(), []);

  // Inject the official Georgia HAUNGO.net SVG lockup once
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
      const world = worldRef.current;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const mathSvg = mathSvgRef.current;
      const mathRig = mathRigRef.current;
      const logoHost = logoHostRef.current;
      const letters = lettersRef.current;
      if (!world || !canvas || !mathSvg || !mathRig || !logoHost || !logoReady || letters.length === 0) {
        return;
      }

      gsap.set(letters, {
        transformOrigin: '50% 50%',
        transformBox: 'fill-box',
      });

      const mathPaths = Array.from(mathSvg.querySelectorAll<SVGGeometryElement>('[data-math-path]'));
      const mathCircles = Array.from(mathSvg.querySelectorAll<SVGCircleElement>('[data-math-circle]'));
      const whisperNodes = Array.from(mathSvg.querySelectorAll<SVGElement>('[data-math-whisper]'));

      // Measure path lengths for GSAP stroke-dashoffset draw-on animation
      const pathLengths = mathPaths.map((p) => {
        const len = typeof p.getTotalLength === 'function' ? p.getTotalLength() : 600;
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: reducedMotion ? 0 : len });
        return len;
      });

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1 });
        gsap.set(logoHost, { opacity: 1, x: 0, rotation: 0 });
        gsap.set(mathPaths, { opacity: 0.24, strokeDashoffset: 0 });
        gsap.set(mathCircles, { opacity: 0.18 });
        gsap.set(whisperNodes, { opacity: 0.2 });
        if (video) {
          video.pause();
          video.style.opacity = '0';
        }
        setSettled(true);
        return;
      }

      // Master GSAP timeline synced directly to video.currentTime (scrubbed every frame)
      const mathTl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });

      // Act 1 late whisper (3.1s – 4.5s): mathematical pivot & tangent construction lines fade in softly
      mathTl.fromTo(
        whisperNodes,
        { opacity: 0 },
        { opacity: 0.42, duration: 1.4, stagger: 0.15 },
        ACT_TIMING.whisperStart,
      );

      // Act 2 draw-on (4.5s – 8.2s): GSAP draws clothoid, golden volutes, epitrochoid & osculating circles
      mathPaths.forEach((p, idx) => {
        const len = pathLengths[idx] ?? 600;
        mathTl.fromTo(
          p,
          { strokeDashoffset: len, opacity: 0 },
          { strokeDashoffset: 0, opacity: idx < 3 ? 0.92 : 0.72, duration: 2.2, ease: 'power2.out' },
          ACT_TIMING.swirlStart + idx * 0.22,
        );
      });

      mathTl.fromTo(
        mathCircles,
        { opacity: 0, scale: 0.86, transformOrigin: '50% 50%', transformBox: 'fill-box' },
        { opacity: 0.58, scale: 1, duration: 1.8, stagger: 0.18, ease: 'power2.out' },
        ACT_TIMING.swirlStart + 0.45,
      );

      // Act 3 peel & soften (12.0s – 17.5s): outer drafting lines relax into subtle living resting hairlines
      mathPaths.forEach((p, idx) => {
        const len = pathLengths[idx] ?? 600;
        mathTl.to(
          p,
          {
            strokeDashoffset: idx % 2 === 0 ? -len * 0.28 : len * 0.22,
            opacity: idx === 5 ? 0.28 : 0.16,
            duration: 3.4,
            ease: 'sine.inOut',
          },
          ACT_TIMING.resolveStart + idx * 0.32,
        );
      });

      mathTl.to(
        mathCircles,
        { opacity: 0.16, duration: 3.0, stagger: 0.15, ease: 'sine.inOut' },
        ACT_TIMING.resolveStart + 0.8,
      );
      mathTl.to(whisperNodes, { opacity: 0.18, duration: 2.6 }, ACT_TIMING.resolveStart + 1.0);

      // Quick setters for butter-smooth GSAP interactive pointer pulse & rig transforms
      const pulseRing = pulseRingRef.current;

      // Resize canvas to crisp devicePixelRatio
      const ctx = canvas.getContext('2d');
      let viewW = world.clientWidth || window.innerWidth;
      let viewH = world.clientHeight || window.innerHeight;
      const syncCanvasSize = () => {
        viewW = world.clientWidth || window.innerWidth;
        viewH = world.clientHeight || window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(viewW * dpr));
        canvas.height = Math.max(1, Math.floor(viewH * dpr));
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      syncCanvasSize();
      const resizeObserver = new ResizeObserver(syncCanvasSize);
      resizeObserver.observe(world);

      // Playback & physics state
      let syntheticTime = 0;
      let videoStarted = false;
      let videoEnded = false;
      let hasSettled = false;
      let lastFrameMs = performance.now();
      let pendulum: PendulumState = createPendulumState();
      const liveStrokes: LiveStroke[] = [];
      let strokeCounter = 0;

      // Pointer interaction state for Act 4 (and gentle nudges late Act 3)
      let dragging = false;
      let lastPointerX = 0;
      let lastPointerY = 0;
      let lastSpawnMs = 0;

      const spawnInteractiveSwirl = (clientX: number, clientY: number, vx: number, vy: number) => {
        const rect = world.getBoundingClientRect();
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const speed = Math.hypot(vx, vy);
        const dir = vx >= 0 ? 1 : -1;

        // Build a lush logarithmic spiral calligraphic flourish curling out from the pointer
        strokeCounter += 1;
        const pts: { x: number; y: number; vx: number; vy: number }[] = [];
        const curlSign = strokeCounter % 2 === 0 ? dir : -dir;
        const baseAngle = Math.atan2(vy, vx) || (dir > 0 ? -0.25 : Math.PI + 0.25);
        const startR = 14 + Math.min(26, speed * 0.45);
        const growth = 0.24;
        const sweep = 3.9 + (strokeCounter % 3) * 0.65;
        const steps = 34;
        for (let i = 0; i <= steps; i += 1) {
          const u = i / steps;
          const theta = baseAngle - curlSign * 0.8 + curlSign * u * sweep;
          const r = startR * Math.exp(growth * u * sweep);
          pts.push({
            x: px + Math.cos(theta) * r - vx * (1 - u) * 0.45,
            y: py + Math.sin(theta) * r * 0.74 - vy * (1 - u) * 0.45,
            vx: vx * 0.05 * (1 - u),
            vy: vy * 0.05 * (1 - u),
          });
        }

        liveStrokes.push({
          points: pts,
          color: LIVE_COLORS[strokeCounter % LIVE_COLORS.length]!,
          width: 6.5 + Math.min(6.0, speed * 0.16),
          life: 0,
          maxLife: 1.35 + (strokeCounter % 3) * 0.22,
          seed: strokeCounter * 11.7,
        });
        if (liveStrokes.length > 16) liveStrokes.shift();

        // GSAP SVG math ripple ring at pointer in 1280×720 SVG coords
        if (pulseRing) {
          const svgX = (px / Math.max(1, rect.width)) * 1280;
          const svgY = (py / Math.max(1, rect.height)) * 720;
          gsap.killTweensOf(pulseRing);
          gsap.fromTo(
            pulseRing,
            { attr: { cx: svgX, cy: svgY, r: 12 }, opacity: 0.65 },
            { attr: { r: 92 + Math.min(50, speed) }, opacity: 0, duration: 0.85, ease: 'power2.out' },
          );
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        if (!hasSettled) return;
        const rect = world.getBoundingClientRect();
        const side = e.clientX - rect.left < rect.width * 0.5 ? -1 : 1;
        pendulum = stepPendulum(pendulum, 0.016, side * 34);
        spawnInteractiveSwirl(e.clientX, e.clientY, side * 18, -8);
      };

      const onPointerMove = (e: PointerEvent) => {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        if (!hasSettled) return;

        const speed = Math.hypot(dx, dy);
        if (speed < 1.5) return;

        const torqueScale = dragging ? 1.55 : 0.72;
        const torque = Math.max(-42, Math.min(42, dx * torqueScale));
        pendulum = stepPendulum(pendulum, 0.016, torque);

        const now = performance.now();
        if (now - lastSpawnMs > (dragging ? 95 : 130)) {
          lastSpawnMs = now;
          spawnInteractiveSwirl(e.clientX, e.clientY, dx, dy);
        }
      };

      const onPointerUp = () => {
        dragging = false;
      };

      const restartExperience = () => {
        syntheticTime = 0;
        videoEnded = false;
        hasSettled = false;
        setSettled(false);
        pendulum = createPendulumState();
        liveStrokes.length = 0;
        if (video) {
          video.currentTime = 0;
          video.style.opacity = '1';
          void video.play().catch(() => {});
        }
      };

      const onDoubleClick = () => {
        restartExperience();
      };

      world.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      world.addEventListener('dblclick', onDoubleClick);

      const onVideoEnded = () => {
        videoEnded = true;
      };
      const onVideoPlaying = () => {
        videoStarted = true;
      };

      if (video) {
        video.addEventListener('ended', onVideoEnded);
        video.addEventListener('playing', onVideoPlaying);
        video.currentTime = 0;
        void video.play().catch(() => {
          // Autoplay blocked fallback: synthetic clock drives the exact choreography cleanly
        });
      }

      // Unified requestAnimationFrame loop syncing video, GSAP math geometry, brush canvas, and logo
      let rafId = 0;
      const tick = (nowMs: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
        lastFrameMs = nowMs;

        // Read playback time from video when playing, else advance synthetic clock smoothly
        let t: number;
        if (video && videoStarted && !video.paused && !videoEnded && !Number.isNaN(video.currentTime)) {
          t = video.currentTime;
          syntheticTime = t;
        } else if (video && videoEnded) {
          syntheticTime = Math.min(VIDEO_DURATION + 2, syntheticTime + dt);
          t = VIDEO_DURATION;
        } else {
          syntheticTime = Math.min(VIDEO_DURATION, syntheticTime + dt);
          t = syntheticTime;
        }

        const sample = sampleRockingState(t);

        if (!hasSettled && sample.resolveProgress >= 0.995) {
          hasSettled = true;
          setSettled(true);
        }

        // Advance interactive damped pendulum in Act 4 (and subtle ambient breathing)
        pendulum = stepPendulum(pendulum, dt, 0);
        const ambientBreath = hasSettled ? Math.sin(nowMs * 0.0011) * 0.006 : 0;
        const totalAngleRad = sample.angleRad + pendulum.angle + ambientBreath;
        const totalAngleDeg = (totalAngleRad * 180) / Math.PI;
        const totalShiftX = sample.rollShift * 26 + pendulum.shiftX * 0.45;

        // 1. Video layer opacity & subtle breathing scale
        if (video) {
          video.style.opacity = sample.videoOpacity.toFixed(4);
        }

        // 2. Scrub GSAP SVG math timeline & pitch rig around the measured rocker pivot (640, 632)
        mathTl.time(Math.min(t, VIDEO_DURATION), false);
        mathRig.setAttribute(
          'transform',
          `translate(${totalShiftX.toFixed(2)}, 0) rotate(${totalAngleDeg.toFixed(3)}, 640, 632)`,
        );

        // Update rolling contact-point marker & tangent line along the slatted table
        if (contactDotRef.current) {
          contactDotRef.current.setAttribute('cx', (640 + totalShiftX * 2.1).toFixed(1));
        }
        if (tangentLineRef.current) {
          const cx = 640 + totalShiftX * 2.1;
          tangentLineRef.current.setAttribute('x1', (cx - 190).toFixed(1));
          tangentLineRef.current.setAttribute('x2', (cx + 190).toFixed(1));
        }

        // 3. Age & drift live interactive dry-brush strokes
        for (let i = liveStrokes.length - 1; i >= 0; i -= 1) {
          const st = liveStrokes[i]!;
          st.life += dt;
          if (st.life >= st.maxLife) {
            liveStrokes.splice(i, 1);
            continue;
          }
          for (const p of st.points) {
            p.x += p.vx * dt * 20;
            p.y += p.vy * dt * 20;
          }
        }

        // 4. Render Canvas 2D dry-brush swirl layer
        if (ctx) {
          renderBrushLayer({
            ctx,
            width: viewW,
            height: viewH,
            ribbons,
            sample,
            interactiveAngle: pendulum.angle + ambientBreath,
            interactiveShiftX: pendulum.shiftX,
            liveStrokes,
          });
        }

        // 5. Staggered peel-in & damped-pendulum rocking for the official HAUNGO.net SVG logo
        logoHost.style.opacity = sample.logoOpacity > 0.005 ? '1' : '0';
        const hostRockDeg = hasSettled ? ((pendulum.angle + ambientBreath) * 180) / Math.PI : 0;
        const hostShiftX = hasSettled ? pendulum.shiftX * 0.4 : 0;
        logoHost.style.transform = `translate3d(${hostShiftX.toFixed(2)}px, 0, 0) rotate(${hostRockDeg.toFixed(3)}deg)`;

        for (let i = 0; i < letters.length; i += 1) {
          const el = letters[i]!;
          const peel = staggeredPeel(sample.resolveProgress, i, letters.length, 0.5);
          const off = LETTER_ARC_OFFSETS[i] ?? { x: 0, y: 0, rot: 0 };
          const rem = 1 - peel;

          // Subtle per-letter pendulum phase ripple when user perturbs the settled logo
          const letterLag = hasSettled ? pendulum.velocity * (i - 4.5) * 0.55 : 0;
          const rockCarry = rem * sample.angleDeg * 1.4;
          const x = off.x * rem * rem + Math.sin(rem * Math.PI) * (i % 2 === 0 ? -18 : 18);
          const y = off.y * rem * rem - Math.sin(rem * Math.PI) * 26 + letterLag * 1.4;
          const rot = off.rot * rem + rockCarry + letterLag;
          const scale = 0.72 + 0.28 * peel;
          const op = clamp01(peel * 1.25);

          gsap.set(el, { x, y, rotation: rot, scale, opacity: op });
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        mathTl.kill();
        world.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        world.removeEventListener('dblclick', onDoubleClick);
        if (video) {
          video.removeEventListener('ended', onVideoEnded);
          video.removeEventListener('playing', onVideoPlaying);
          video.pause();
        }
      };
    },
    { scope: worldRef, dependencies: [logoReady, reducedMotion, ribbons, mathSpec] },
  );

  return (
    <div ref={worldRef} className="rr-world" data-settled={settled ? 'true' : 'false'}>
      <style>{styles}</style>

      <div className="rr-video-layer" aria-hidden="true">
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

      <canvas ref={canvasRef} className="rr-brush-canvas" aria-hidden="true" />

      <svg
        ref={mathSvgRef}
        className="rr-math-svg"
        viewBox="0 0 1280 720"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {/* Static table horizon & rolling contact-point construction line */}
        <g data-math-whisper="true" opacity="0">
          <line
            ref={tangentLineRef}
            x1="450"
            y1="632"
            x2="830"
            y2="632"
            stroke={ROCKING_PALETTE.draftingSage}
            strokeWidth="1"
            strokeDasharray="6 6"
          />
          <circle
            ref={contactDotRef}
            cx="640"
            cy="632"
            r="4.5"
            fill="none"
            stroke={ROCKING_PALETTE.creamHighlight}
            strokeWidth="1.25"
          />
          <line
            x1="640"
            y1="618"
            x2="640"
            y2="646"
            stroke={ROCKING_PALETTE.draftingSage}
            strokeWidth="0.9"
          />
        </g>

        {/* Rocking mathematical rig pitched around the real wooden runner pivot */}
        <g ref={mathRigRef}>
          {/* Osculating circles & drafting crosshairs */}
          {mathSpec.osculatingCircles.map((c, idx) => (
            <circle
              key={`osc-${idx}`}
              data-math-circle="true"
              cx={c.cx}
              cy={c.cy}
              r={c.r}
              fill="none"
              stroke={idx % 2 === 0 ? ROCKING_PALETTE.draftingSage : ROCKING_PALETTE.creamHighlight}
              strokeWidth={idx === 4 ? 0.9 : 1.05}
              strokeDasharray={idx % 2 === 0 ? '4 7' : '2 5'}
              opacity="0"
            />
          ))}

          {/* Tangent construction axes through the main volute centers */}
          <g data-math-whisper="true" opacity="0">
            <line
              x1="332"
              y1="488"
              x2="955"
              y2="430"
              stroke={ROCKING_PALETTE.honeyWood}
              strokeWidth="0.85"
              strokeDasharray="3 6"
            />
            <line
              x1="640"
              y1="632"
              x2="955"
              y2="430"
              stroke={ROCKING_PALETTE.draftingSage}
              strokeWidth="0.85"
              strokeDasharray="5 5"
            />
            <line
              x1="640"
              y1="632"
              x2="332"
              y2="488"
              stroke={ROCKING_PALETTE.draftingSage}
              strokeWidth="0.85"
              strokeDasharray="5 5"
            />
          </g>

          {/* True parametric math curves animated by GSAP */}
          <path
            data-math-path="true"
            d={mathSpec.mainClothoidD}
            fill="none"
            stroke={ROCKING_PALETTE.creamHighlight}
            strokeWidth="1.75"
            strokeLinecap="round"
            opacity="0"
          />
          <path
            data-math-path="true"
            d={mathSpec.rightVoluteD}
            fill="none"
            stroke={ROCKING_PALETTE.honeyWood}
            strokeWidth="1.85"
            strokeLinecap="round"
            opacity="0"
          />
          <path
            data-math-path="true"
            d={mathSpec.runnerArcD}
            fill="none"
            stroke={ROCKING_PALETTE.crimsonVivid}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0"
          />
          <path
            data-math-path="true"
            d={mathSpec.counterClothoidD}
            fill="none"
            stroke={ROCKING_PALETTE.draftingSage}
            strokeWidth="1.25"
            strokeDasharray="8 5"
            opacity="0"
          />
          <path
            data-math-path="true"
            d={mathSpec.innerVoluteD}
            fill="none"
            stroke={ROCKING_PALETTE.creamHighlight}
            strokeWidth="1.2"
            opacity="0"
          />
          <path
            data-math-path="true"
            d={mathSpec.orbitalArcD}
            fill="none"
            stroke={ROCKING_PALETTE.honeyWood}
            strokeWidth="1.15"
            strokeDasharray="6 6"
            opacity="0"
          />
        </g>

        {/* Interactive pointer math ripple ring */}
        <circle
          ref={pulseRingRef}
          cx="640"
          cy="360"
          r="12"
          fill="none"
          stroke={ROCKING_PALETTE.draftingSage}
          strokeWidth="1.2"
          strokeDasharray="4 4"
          opacity="0"
        />
      </svg>

      <div className="rr-logo-stage">
        <div
          ref={logoHostRef}
          className="rr-mark-host"
          role="img"
          aria-label="HaunGo.net"
          style={{ opacity: reducedMotion ? 1 : 0 }}
        />
      </div>

      <span className="rr-subtle-hint" data-visible={settled && !reducedMotion ? 'true' : 'false'}>
        drag or hover to rock · double-click to replay
      </span>
    </div>
  );
}
