import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { DISC, orbitArcs, VIEWBOX } from './geometry';
import { createIntroTimeline } from './gsap/intro';
import { createParallax, type Depth, type Parallax } from './gsap/parallax';
import { WORDMARK_PATH, WORDMARK_TRANSFORM } from './lettering';
import {
  BACK_DISC_STARS,
  DISC_STARS,
  FRONT_DISC_STARS,
  SKY,
  SKY_STARS,
  sparkPath,
  starsNear,
  type Star,
} from './stars';
import { vectorForks } from './vector';
import styles from './piece.module.css';

const BLUE = '#0166B3';
const RED = '#ED1D26';
const ORBIT = orbitArcs();
const TONGUE = vectorForks();
const REACH = 26;
const VIEW = `${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.width} ${VIEWBOX.height}`;

function toSvg(svg: SVGSVGElement, clientX: number, clientY: number) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return undefined;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: point.y, scale: matrix.a };
}

/** Classic planet-and-vector insignia, redrawn with the HAUNGO.net wordmark and glimmering stars. */
export function Nasa({ reducedMotion }: { reducedMotion: boolean }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const skyRef = useRef<SVGSVGElement>(null);
  const insigniaRef = useRef<HTMLDivElement>(null);
  const parallax = useRef<Parallax | null>(null);
  const lastLit = useRef(new Map<string, number>());
  const [focusIndex, setFocusIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useGSAP(
    () => {
      const scene = sceneRef.current;
      if (!scene) return;
      const sky = scene.querySelector(`.${styles.sky}`);
      const stage = scene.querySelector(`.${styles.stage}`);
      if (!sky || !stage) return;

      const settled = () => {
        gsap.set(sky, { opacity: 0.85 });
        gsap.set(stage, { opacity: 1 });
        scene.dataset.settled = 'true';
      };

      delete scene.dataset.settled;
      if (reducedMotion) {
        settled();
        return;
      }

      const timeline = createIntroTimeline(sky, stage, settled);
      return () => {
        timeline.kill();
      };
    },
    { scope: sceneRef, dependencies: [reducedMotion] },
  );

  useGSAP(
    () => {
      const scene = sceneRef.current;
      const insignia = insigniaRef.current;
      if (!scene || !insignia || reducedMotion) return;
      const toy = createParallax(scene, insignia);
      parallax.current = toy;
      return () => {
        toy.stop();
        parallax.current = null;
      };
    },
    { scope: sceneRef, dependencies: [reducedMotion], revertOnUpdate: true },
  );

  const settleParallax = () => {
    parallax.current?.rest();
  };

  const glimmer = (star: Star) => {
    const now = performance.now();
    if (now - (lastLit.current.get(star.id) ?? 0) < 700) return;
    lastLit.current.set(star.id, now);
    const node = sceneRef.current?.querySelector<SVGGElement>(`[data-star="${star.id}"]`);
    const glow = node?.querySelector<SVGElement>('[data-glow]');
    const flare = node?.querySelector<SVGElement>('[data-flare]');
    if (!glow || !flare) return;
    if (reducedMotion) {
      glow.animate([{ opacity: 0.9 }, { opacity: 0.9 }], { duration: 900 });
      flare.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 900 });
      return;
    }
    glow.animate(
      [
        { opacity: 0, transform: 'scale(0.4)', easing: 'ease-out' },
        { opacity: 1, transform: 'scale(1.2)', offset: 0.2, easing: 'ease-in' },
        { opacity: 0, transform: 'scale(0.8)' },
      ],
      { duration: 1100 },
    );
    flare.animate(
      [
        { opacity: 0, transform: 'scale(0.2) rotate(0deg)', easing: 'ease-out' },
        { opacity: 1, transform: 'scale(1.25) rotate(25deg)', offset: 0.25, easing: 'ease-in' },
        { opacity: 0, transform: 'scale(0.5) rotate(60deg)' },
      ],
      { duration: 1000 },
    );
  };

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch' && event.buttons === 0 && event.type === 'pointermove') {
      return;
    }
    if (!paused) parallax.current?.move(event.clientX, event.clientY);
    const svg = svgRef.current;
    const sky = skyRef.current;
    if (!svg || !sky) return;
    const inDisc = toSvg(svg, event.clientX, event.clientY);
    if (inDisc) {
      const reach = REACH / inDisc.scale;
      for (const star of starsNear(DISC_STARS, inDisc.x, inDisc.y, reach)) glimmer(star);
      if (Math.hypot(inDisc.x - DISC.cx, inDisc.y - DISC.cy) < DISC.r) return;
    }
    const inSky = toSvg(sky, event.clientX, event.clientY);
    if (!inSky) return;
    for (const star of starsNear(SKY_STARS, inSky.x, inSky.y, REACH / inSky.scale)) glimmer(star);
  };

  const focusStar = (index: number) => {
    const count = DISC_STARS.length;
    const next = (index + count) % count;
    setFocusIndex(next);
    const star = DISC_STARS[next];
    if (star) {
      lastLit.current.delete(star.id);
      glimmer(star);
    }
  };

  const onStarKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: focusIndex + 1,
      ArrowDown: focusIndex + 1,
      ArrowLeft: focusIndex - 1,
      ArrowUp: focusIndex - 1,
      Home: 0,
      End: DISC_STARS.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    focusStar(next);
  };

  const focused = DISC_STARS[focusIndex];

  return (
    <div
      ref={sceneRef}
      className={styles.scene}
      data-motion={reducedMotion ? 'reduce' : 'full'}
      data-paused={paused ? 'true' : 'false'}
      onPointerMove={onPointer}
      onPointerDown={(event) => {
        onPointer(event);
        if (paused || (event.target as Element).closest('button')) return;
        parallax.current?.poke(event.clientX, event.clientY);
      }}
      onPointerLeave={settleParallax}
      onPointerCancel={settleParallax}
    >
      <div className={styles.backSpace} data-layer="back-space" />
      <svg
        ref={skyRef}
        className={styles.sky}
        data-layer="stars"
        data-depth="sky"
        viewBox={`0 0 ${SKY.width} ${SKY.height}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <GlowDefs id="nasa-glow" />
        {SKY_STARS.map((star, index) => (
          <StarMark key={star.id} star={star} index={index} glowId="nasa-glow" />
        ))}
      </svg>
      <div ref={insigniaRef} className={styles.insignia}>
        <div className={styles.mark} role="img" aria-label="HaunGo.net">
          <div className={styles.stage} data-layer="stage">
            <Layer name="disc" depth="disc">
              <circle cx={DISC.cx} cy={DISC.cy} r={DISC.r} fill={BLUE} />
            </Layer>
            <Layer name="stars" depth="stars" svgRef={svgRef}>
              <GlowDefs id="nasa-glow-disc" />
              {BACK_DISC_STARS.map((star, index) => (
                <StarMark key={star.id} star={star} index={index + 3} glowId="nasa-glow-disc" />
              ))}
            </Layer>
            <Layer name="back-ring" depth="ring">
              <path fill="#fff" d={ORBIT.lead} />
            </Layer>
            <Layer name="back-tongue-fork" depth="tongue">
              <path fill={RED} d={TONGUE.back} />
            </Layer>
            <Layer name="haungo-net" depth="words">
              <path transform={WORDMARK_TRANSFORM} fill="#fff" d={WORDMARK_PATH} />
            </Layer>
            <Layer name="front-tongue-fork" depth="tongue">
              <path fill={RED} d={TONGUE.front} />
            </Layer>
            <Layer name="front-ring" depth="ring">
              <path fill="#fff" d={ORBIT.rest} />
            </Layer>
            <Layer name="ring-joint" depth="ring">
              <path fill="#fff" d={ORBIT.joint} />
            </Layer>
            <Layer name="front-stars" depth="stars">
              <GlowDefs id="nasa-glow-front" />
              {FRONT_DISC_STARS.map((star, index) => (
                <StarMark key={star.id} star={star} index={index + 40} glowId="nasa-glow-front" />
              ))}
            </Layer>
          </div>
        </div>
        {focused ? (
          <div className={styles.focusLayer} data-depth="stars">
            <button
              type="button"
              className={styles.starFocus}
              style={{
                left: `${(focused.x / VIEWBOX.width) * 100}%`,
                top: `${(focused.y / VIEWBOX.height) * 100}%`,
              }}
              aria-label="Stars. Use the arrow keys to move between them."
              onFocus={() => {
                focusStar(focusIndex);
              }}
              onClick={(event) => {
                focusStar(focusIndex);
                if (paused) return;
                const box = event.currentTarget.getBoundingClientRect();
                parallax.current?.poke(box.x + box.width / 2, box.y + box.height / 2);
              }}
              onKeyDown={onStarKey}
            />
          </div>
        ) : null}
      </div>
      {reducedMotion ? null : (
        <button
          type="button"
          className={styles.pause}
          onClick={() => {
            if (!paused) settleParallax();
            setPaused(!paused);
          }}
        >
          {paused ? 'Play' : 'Pause'}
        </button>
      )}
      <div className={styles.frontSpace} data-layer="front-space" />
    </div>
  );
}

function Layer({
  name,
  depth,
  svgRef,
  children,
}: {
  name: string;
  depth: Depth;
  svgRef?: { current: SVGSVGElement | null };
  children: ReactNode;
}) {
  return (
    <div className={styles.layer} data-layer={name} data-depth={depth}>
      <svg ref={svgRef} className={styles.svg} viewBox={VIEW} aria-hidden="true">
        {children}
      </svg>
    </div>
  );
}

function GlowDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={id}>
        <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
        <stop offset="0.25" stopColor="#d6ecff" stopOpacity="0.55" />
        <stop offset="1" stopColor="#8cc8ff" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

function StarMark({ star, index, glowId }: { star: Star; index: number; glowId: string }) {
  const spark = star.kind === 'spark';
  const glint = spark ? star.r * 1.8 : star.r * 4.2;
  return (
    <g transform={`translate(${star.x} ${star.y})`} data-star={star.id}>
      <circle data-glow className={styles.glow} r={glint * 1.6} fill={`url(#${glowId})`} />
      <g
        className={spark ? styles.spark : styles.dot}
        style={{
          animationDelay: `${-((index * 0.73) % 6)}s`,
          animationDuration: `${3.6 + ((index * 1.37) % 3.2)}s`,
        }}
      >
        {spark ? (
          <>
            <circle className={styles.halo} r={glint * 1.6} fill={`url(#${glowId})`} />
            <path d={sparkPath(star.r)} fill="#fff" />
          </>
        ) : (
          <circle r={star.r} fill="#fff" />
        )}
      </g>
      <path data-flare className={styles.flare} d={sparkPath(glint)} fill="#fff" />
    </g>
  );
}
