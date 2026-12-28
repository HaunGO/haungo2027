import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import crystalLeftUrl from './assets/crystal-left.webp';
import crystalRightUrl from './assets/crystal-right.webp';
import crystalTopUrl from './assets/crystal-top.webp';
import depthUrl from './assets/landscape-depth.webp';
import moodUrl from './assets/landscape-mood-loop.mp4';
import { DEPTH, TUNE } from './config';
import styles from './experiment.module.css';
import { Lockup, SHEEN, sheenTransform } from './Lockup';
import { createMoodParallax } from './moodParallax';

const TILES = ['top', 'left', 'right'] as const;
const CRYSTALS = { top: crystalTopUrl, left: crystalLeftUrl, right: crystalRightUrl } as const;
/** Crystal group, in the open space under HAUNGO and left of .net. */
const LOCKUP = { width: 435, height: 183 };
const OPEN = { left: 0, right: 258, top: 106, bottom: 181 };
/** The 263 × 193 crystal group and the box its shards visibly fill inside it. */
const GROUP = { width: 263, left: 11, top: 10, right: 253, bottom: 183 };
const SCALE = ((OPEN.bottom - OPEN.top) / (GROUP.bottom - GROUP.top)) * 1.15;
/** Shift from the center of that space, in lockup units. */
const NUDGE = { x: -12, y: 34 };
const EMBLEM = {
  width: (GROUP.width * SCALE) / LOCKUP.width,
  left:
    ((OPEN.left + OPEN.right) / 2 - ((GROUP.left + GROUP.right) / 2) * SCALE + NUDGE.x) /
    LOCKUP.width,
  top:
    ((OPEN.top + OPEN.bottom) / 2 - ((GROUP.top + GROUP.bottom) / 2) * SCALE + NUDGE.y) /
    LOCKUP.height,
};

/** 007: a looping valley, the legend title, and three still crystals. */
export function LegendStage({ reducedMotion }: { reducedMotion: boolean }) {
  const worldRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<SVGLinearGradientElement>(null);
  const emblemRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const world = worldRef.current;
    const scene = sceneRef.current;
    const title = titleRef.current;
    const mark = markRef.current;
    const sheen = sheenRef.current;
    const emblem = emblemRef.current;
    const veil = veilRef.current;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!world || !scene || !title || !mark || !sheen || !emblem || !veil || !video || !canvas) {
      return;
    }
    const tiles = [...emblem.querySelectorAll('img')];
    const lockup = mark.querySelector('svg');
    if (!lockup) return;

    const depth = new Image();
    depth.src = depthUrl;
    let parallax: ReturnType<typeof createMoodParallax> = null;
    const startParallax = () => {
      if (reducedMotion || parallax || !depth.complete || depth.naturalWidth === 0) return;
      parallax = createMoodParallax(canvas, video, depth);
      canvas.hidden = parallax === null;
    };
    depth.addEventListener('load', startParallax);
    startParallax();

    const pointer = { x: 0, y: 0, seen: false };
    const eased = { x: 0, y: 0 };
    let frame = 0;
    let last = 0;
    let hidden = document.hidden;

    const stageBox = () => world.getBoundingClientRect();

    const layoutEmblem = () => {
      const stage = stageBox();
      const mark = lockup.getBoundingClientRect();
      emblem.style.width = `${String(mark.width * EMBLEM.width)}px`;
      emblem.style.left = `${String(mark.left - stage.left + mark.width * EMBLEM.left)}px`;
      emblem.style.top = `${String(mark.top - stage.top + mark.height * EMBLEM.top)}px`;
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = last === 0 ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      if (hidden) return;

      const stage = stageBox();
      const targetX = pointer.seen ? pointer.x / stage.width - 0.5 : 0;
      const targetY = pointer.seen ? pointer.y / stage.height - 0.5 : 0;
      const follow = 1 - Math.exp(-dt / TUNE.parallaxDamping);
      eased.x += (targetX - eased.x) * follow;
      eased.y += (targetY - eased.y) * follow;
      if (!reducedMotion) {
        title.style.transform = `translate3d(${String(-eased.x * 2 * DEPTH.title)}px, ${String(-eased.y * DEPTH.title)}px, 0)`;
        parallax?.draw(eased.x, eased.y);
      }

      layoutEmblem();
    };

    const onPointerMove = (event: PointerEvent) => {
      const stage = stageBox();
      pointer.x = event.clientX - stage.left;
      pointer.y = event.clientY - stage.top;
      pointer.seen = true;
    };

    const onVisibility = () => {
      hidden = document.hidden;
    };

    world.addEventListener('pointermove', onPointerMove);
    document.addEventListener('visibilitychange', onVisibility);

    const intro = gsap.timeline();
    const band = { x: SHEEN.from };
    const paintSheen = () => {
      sheen.setAttribute('gradientTransform', sheenTransform(band.x));
    };
    if (!reducedMotion) {
      gsap.set(veil, { opacity: 1 });
      gsap.set(scene, { scale: 1.16 });
      gsap.set(mark, { opacity: 0 });
      gsap.set(tiles, { opacity: 0, y: 22, scale: 0.9 });
      paintSheen();
      intro
        .to(veil, { opacity: 0, duration: 2.8, ease: 'power1.inOut' }, 0.25)
        .to(scene, { scale: 1, duration: 9.6, ease: 'sine.inOut' }, 0)
        .to(mark, { opacity: 1, duration: 3.6, ease: 'sine.inOut' }, 3.4)
        .fromTo(
          band,
          { x: SHEEN.from },
          { x: SHEEN.to, duration: 2.6, ease: 'power1.inOut', onUpdate: paintSheen },
          5.1,
        )
        .to(
          tiles,
          { opacity: 1, y: 0, scale: 1, duration: 1.35, stagger: 0.16, ease: 'power3.out' },
          6.7,
        )
        .fromTo(
          band,
          { x: SHEEN.from },
          { x: SHEEN.to, duration: 1.8, ease: 'sine.inOut', onUpdate: paintSheen },
          8.3,
        );
    }

    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      intro.kill();
      gsap.killTweensOf([world, scene, title, mark, band, emblem, veil, tiles]);
      world.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      depth.removeEventListener('load', startParallax);
      parallax?.destroy();
    };
  }, [reducedMotion]);

  return (
    <div ref={worldRef} className={styles.world}>
      <div ref={sceneRef} className={styles.scene} aria-hidden="true">
        <video
          ref={videoRef}
          className={styles.mood}
          src={moodUrl}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
        />
        <canvas ref={canvasRef} className={styles.moodCanvas} hidden={reducedMotion} />
      </div>

      <div ref={veilRef} className={styles.veil} aria-hidden="true" />

      <div ref={titleRef} className={styles.titleWrap}>
        <div ref={markRef} className={styles.mark}>
          <Lockup sheenRef={sheenRef} />
        </div>
      </div>

      <div ref={emblemRef} className={styles.emblem} aria-hidden="true">
        {TILES.map((id) => (
          <img
            key={id}
            className={`${styles.crystal ?? ''} ${styles[id] ?? ''}`}
            src={CRYSTALS[id]}
            data-crystal={id}
            alt=""
            draggable={false}
          />
        ))}
      </div>
    </div>
  );
}
