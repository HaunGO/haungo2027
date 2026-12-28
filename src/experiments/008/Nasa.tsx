import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { DISC, orbitPath, VIEWBOX } from './geometry';
import { createIntroTimeline } from './gsap/intro';
import { LOCKUP_PATH, LOCKUP_SCALE, LOCKUP_TRANSFORM } from './lettering';
import { DISC_STARS, SKY, SKY_STARS, sparkPath, starsNear, type Star } from './stars';
import { vectorPath } from './vector';
import styles from './experiment.module.css';

const BLUE = '#0166B3';
const RED = '#ED1D26';
const ORBIT = orbitPath();
const VECTOR = vectorPath();
const REACH = 26;

function toSvg(svg: SVGSVGElement, clientX: number, clientY: number) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return undefined;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: point.y, scale: matrix.a };
}

/** Classic planet-and-vector insignia, redrawn with the HAUNGO.net lockup and glimmering stars. */
export function Nasa({ reducedMotion }: { reducedMotion: boolean }) {
  const worldRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const skyRef = useRef<SVGSVGElement>(null);
  const lastLit = useRef(new Map<string, number>());
  const [focusIndex, setFocusIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useGSAP(
    () => {
      const world = worldRef.current;
      if (!world) return;
      const sky = world.querySelector(`.${styles.sky}`);
      const scene = world.querySelector(`.${styles.scene}`);
      if (!sky || !scene) return;

      const settled = () => {
        gsap.set(sky, { opacity: 0.85 });
        gsap.set(scene, { opacity: 1 });
        world.dataset.settled = 'true';
      };

      delete world.dataset.settled;
      if (reducedMotion) {
        settled();
        return;
      }

      const timeline = createIntroTimeline(sky, scene, settled);
      return () => {
        timeline.kill();
      };
    },
    { scope: worldRef, dependencies: [reducedMotion] },
  );

  const glimmer = (star: Star) => {
    const now = performance.now();
    if (now - (lastLit.current.get(star.id) ?? 0) < 700) return;
    lastLit.current.set(star.id, now);
    const node = worldRef.current?.querySelector<SVGGElement>(`[data-star="${star.id}"]`);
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
      ref={worldRef}
      className={styles.world}
      data-motion={reducedMotion ? 'reduce' : 'full'}
      data-paused={paused ? 'true' : 'false'}
      onPointerMove={onPointer}
      onPointerDown={onPointer}
    >
      <svg
        ref={skyRef}
        className={styles.sky}
        viewBox={`0 0 ${SKY.width} ${SKY.height}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="nasa-glow">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.25" stopColor="#d6ecff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#8cc8ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {SKY_STARS.map((star, index) => (
          <StarMark key={star.id} star={star} index={index} />
        ))}
      </svg>
      <div className={styles.scene}>
        <div className={styles.mark} role="img" aria-label="HaunGo.net">
          <svg
            ref={svgRef}
            className={styles.svg}
            viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.width} ${VIEWBOX.height}`}
            aria-hidden="true"
          >
            <circle cx={DISC.cx} cy={DISC.cy} r={DISC.r} fill={BLUE} />
            {DISC_STARS.map((star, index) => (
              <StarMark key={star.id} star={star} index={index + 3} />
            ))}
            <mask id="nasa-orbit-gap" maskUnits="userSpaceOnUse" {...VIEWBOX}>
              <rect {...VIEWBOX} fill="#fff" />
              <path
                transform={LOCKUP_TRANSFORM}
                d={LOCKUP_PATH}
                fill="#000"
                stroke="#000"
                strokeWidth={8 / LOCKUP_SCALE}
                strokeLinejoin="round"
              />
            </mask>
            <path fill={RED} d={VECTOR} />
            <path fill="#fff" d={ORBIT} mask="url(#nasa-orbit-gap)" />
            <path transform={LOCKUP_TRANSFORM} fill="#fff" d={LOCKUP_PATH} />
          </svg>
        </div>
        {focused ? (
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
            onClick={() => {
              focusStar(focusIndex);
            }}
            onKeyDown={onStarKey}
          />
        ) : null}
      </div>
      {reducedMotion ? null : (
        <button
          type="button"
          className={styles.pause}
          onClick={() => {
            setPaused((current) => !current);
          }}
        >
          {paused ? 'Play' : 'Pause'}
        </button>
      )}
    </div>
  );
}

function StarMark({ star, index }: { star: Star; index: number }) {
  const spark = star.kind === 'spark';
  const glint = spark ? star.r * 1.8 : star.r * 4.2;
  return (
    <g transform={`translate(${star.x} ${star.y})`} data-star={star.id}>
      <circle data-glow className={styles.glow} r={glint * 1.6} fill="url(#nasa-glow)" />
      <g
        className={spark ? styles.spark : styles.dot}
        style={{
          animationDelay: `${-((index * 0.73) % 6)}s`,
          animationDuration: `${3.6 + ((index * 1.37) % 3.2)}s`,
        }}
      >
        {spark ? (
          <>
            <circle className={styles.halo} r={glint * 1.6} fill="url(#nasa-glow)" />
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
