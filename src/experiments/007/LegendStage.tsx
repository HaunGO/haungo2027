import gsap from 'gsap';
import { useEffect, useRef, type CSSProperties } from 'react';
import depthUrl from './assets/landscape-depth.webp';
import moodUrl from './assets/landscape-mood-loop.mp4';
import tileUrl from './assets/tile.webp';
import titleUrl from './assets/title.webp';
import { DEPTH, TUNE } from './config';
import styles from './experiment.module.css';
import { createMoodParallax } from './moodParallax';

const TILES = ['top', 'left', 'right'] as const;
/** Gold-tile group on the cropped title, from the handoff placement on the 1774×887 canvas. */
const TITLE_CROP = { left: 196, top: 150, width: 1332, height: 572 };
const EMBLEM_BASE = {
  left: (747 - TITLE_CROP.left) / TITLE_CROP.width,
  top: (515 - TITLE_CROP.top) / TITLE_CROP.height,
  width: 236 / TITLE_CROP.width,
};
const EMBLEM = {
  width: EMBLEM_BASE.width * 1.16,
  left: EMBLEM_BASE.left + EMBLEM_BASE.width / 2 - (EMBLEM_BASE.width * 1.16) / 2,
  top: EMBLEM_BASE.top + 0.09,
};

/** 007: a looping valley, the legend title, and three still gold tiles. */
export function LegendStage({ reducedMotion }: { reducedMotion: boolean }) {
  const worldRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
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
      const mark = title.getBoundingClientRect();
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
        title.style.transform = `translate(-50%, -50%) translate3d(${String(-eased.x * 2 * DEPTH.title)}px, ${String(-eased.y * DEPTH.title)}px, 0)`;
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
    if (!reducedMotion) {
      gsap.set(veil, { opacity: 1 });
      gsap.set(scene, { scale: 1.16 });
      gsap.set(mark, { opacity: 0, y: 36, scale: 0.94 });
      gsap.set(tiles, { opacity: 0, y: 22, scale: 0.9 });
      gsap.set(sheen, { backgroundPosition: '140% 0' });
      intro
        .to(veil, { opacity: 0, duration: 2.8, ease: 'power1.inOut' }, 0.25)
        .to(scene, { scale: 1, duration: 9.6, ease: 'sine.inOut' }, 0)
        .to(mark, { opacity: 1, y: 0, scale: 1, duration: 3.6, ease: 'sine.inOut' }, 3.4)
        .fromTo(
          sheen,
          { backgroundPosition: '140% 0' },
          { backgroundPosition: '-40% 0', duration: 2.6, ease: 'power1.inOut' },
          5.1,
        )
        .to(
          tiles,
          { opacity: 1, y: 0, scale: 1, duration: 1.35, stagger: 0.16, ease: 'power3.out' },
          6.7,
        )
        .fromTo(
          sheen,
          { backgroundPosition: '140% 0' },
          { backgroundPosition: '-40% 0', duration: 1.8, ease: 'sine.inOut' },
          8.3,
        );
    }

    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      intro.kill();
      gsap.killTweensOf([world, scene, title, mark, sheen, emblem, veil, tiles]);
      world.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      depth.removeEventListener('load', startParallax);
      parallax?.destroy();
    };
  }, [reducedMotion]);

  const art = {
    '--legend-title': `url(${titleUrl})`,
  } as CSSProperties;

  return (
    <div ref={worldRef} className={styles.world} style={art}>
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
          <img
            className={styles.title}
            src={titleUrl}
            alt="The Legend of HaunGo.net"
            draggable={false}
          />
          <div ref={sheenRef} className={styles.sheen} aria-hidden="true" />
        </div>
      </div>

      <div ref={emblemRef} className={styles.emblem} aria-hidden="true">
        {TILES.map((id) => (
          <img
            key={id}
            className={`${styles.tile ?? ''} ${styles[id] ?? ''}`}
            src={tileUrl}
            alt=""
            draggable={false}
          />
        ))}
      </div>
    </div>
  );
}
