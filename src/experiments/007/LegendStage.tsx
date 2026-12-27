import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import chestUrl from './assets/chest.webp';
import foregroundUrl from './assets/foreground.webp';
import mountainsUrl from './assets/mountains.webp';
import ridgesUrl from './assets/ridges.webp';
import skyUrl from './assets/sky.webp';
import swordUrl from './assets/sword.webp';
import crystalLeftUrl from './assets/crystal-left.webp';
import crystalRightUrl from './assets/crystal-right.webp';
import crystalTopUrl from './assets/crystal-top.webp';
import titleUrl from './assets/title.webp';
import valleyUrl from './assets/valley.webp';
import { DEPTH, TUNE, type PlaneName } from './config';
import styles from './experiment.module.css';
import {
  createRound,
  strike,
  tick,
  TILE_IDS,
  tileLabel,
  touch,
  type Round,
  type TileId,
} from './puzzle';
import { bladeTip, segmentHitsBox, type Point } from './sword';

const PLANES = ['sky', 'mountains', 'ridges', 'valley', 'foreground'] as const;
const CRYSTALS = { top: crystalTopUrl, left: crystalLeftUrl, right: crystalRightUrl } as const;
/** Crystal group relative to the cropped title, measured from the approved wordmark. */
const EMBLEM = { left: 0.4039, top: 0.6416, width: 0.1974, aspect: 193 / 263 };

interface Sample extends Point {
  readonly at: number;
}

function samePhases(a: Round, b: Round): boolean {
  return a.phase === b.phase && TILE_IDS.every((id) => a.tiles[id].phase === b.tiles[id].phase);
}

/** 007: a cinematic valley, a sword, and three broken crystals to bring back into line. */
export function LegendStage({ reducedMotion }: { reducedMotion: boolean }) {
  const worldRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const emblemRef = useRef<HTMLDivElement>(null);
  const swordRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const planeRefs = useRef<Partial<Record<PlaneName, HTMLDivElement | null>>>({});
  const tileRefs = useRef<Partial<Record<TileId, HTMLButtonElement | null>>>({});

  const roundRef = useRef<Round | null>(null);
  const [round, setRound] = useState<Round>(createRound);
  const [ready, setReady] = useState(reducedMotion);
  const [equipped, setEquipped] = useState(false);
  const [status, setStatus] = useState('');

  const equippedRef = useRef(false);
  const readyRef = useRef(reducedMotion);
  const beginSwingRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    equippedRef.current = equipped;
    readyRef.current = ready;
  }, [equipped, ready]);

  const commit = (next: Round) => {
    const before = roundRef.current ?? createRound();
    roundRef.current = next;
    if (!samePhases(before, next)) setRound(next);
    if (next.phase === 'solved' && before.phase !== 'solved') {
      setStatus('The three crystals are aligned. A treasure chest appears.');
    } else if (next.phase === 'active' && before.phase === 'idle') {
      setStatus(
        reducedMotion
          ? 'The puzzle has begun. Turn each crystal until it faces you.'
          : 'The crystals are spinning. Stop each one facing you.',
      );
    }
  };
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });

  useEffect(() => {
    const world = worldRef.current;
    const scene = sceneRef.current;
    const title = titleRef.current;
    const sheen = sheenRef.current;
    const emblem = emblemRef.current;
    const sword = swordRef.current;
    const canvas = canvasRef.current;
    if (!world || !scene || !title || !sheen || !emblem || !sword || !canvas) return;

    roundRef.current = createRound();
    const context = canvas.getContext('2d');
    const pointer = { x: 0, y: 0, seen: false };
    const eased = { x: 0, y: 0 };
    const grip = { x: 0, y: 0, rotation: -28 };
    const samples: Sample[] = [];
    const struck = new Set<TileId>();
    let swinging = false;
    let swingFrom = 0;
    let swingStarted = 0;
    let lastTip: Point | null = null;
    let frame = 0;
    let last = 0;
    let hidden = document.hidden;
    let drag: {
      id: number;
      x: number;
      y: number;
      at: number;
      moved: boolean;
      pickedUp: boolean;
    } | null = null;

    const stageBox = () => world.getBoundingClientRect();

    const layoutEmblem = () => {
      const stage = stageBox();
      const narrow = stage.width <= 640 || stage.height <= 512;
      if (narrow) {
        const width = Math.min(stage.width * 0.62, 230);
        const height = width * EMBLEM.aspect;
        emblem.style.width = `${String(width)}px`;
        emblem.style.left = `${String((stage.width - width) / 2)}px`;
        emblem.style.top = `${String(stage.height - 248 - height)}px`;
        return;
      }
      const mark = title.getBoundingClientRect();
      emblem.style.width = `${String(mark.width * EMBLEM.width)}px`;
      emblem.style.left = `${String(mark.left - stage.left + mark.width * EMBLEM.left)}px`;
      emblem.style.top = `${String(mark.top - stage.top + mark.height * EMBLEM.top)}px`;
    };

    const placeSword = () => {
      const stage = stageBox();
      const width = sword.offsetWidth;
      const height = sword.offsetHeight;
      const narrow = stage.width <= 640 || stage.height <= 512;
      if (!equippedRef.current) {
        const restX = narrow ? Math.max(42, width * 0.22) : stage.width * 0.16;
        const restY = stage.height - (narrow ? 102 : 132);
        grip.x += (restX - grip.x) * 0.16;
        grip.y += (restY - grip.y) * 0.16;
        grip.rotation += ((narrow ? -18 : -32) - grip.rotation) * 0.12;
      } else if (!swinging && pointer.seen) {
        grip.x += (pointer.x - grip.x) * 0.34;
        grip.y += (pointer.y - grip.y) * 0.34;
        if (!narrow) {
          const aim = Math.max(-28, Math.min(22, (pointer.x - grip.x) * 0.04));
          grip.rotation += (aim - grip.rotation) * 0.18;
        }
      }
      sword.style.transform = `translate(${String(grip.x - width * 0.15)}px, ${String(grip.y - height * 0.5)}px) rotate(${String(grip.rotation)}deg)`;
    };

    const drawTrails = (now: number) => {
      if (!context) return;
      const stage = stageBox();
      const width = Math.round(stage.width);
      const height = Math.round(stage.height);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.clearRect(0, 0, width, height);
      while (samples.length > 0 && now - (samples[0]?.at ?? now) > TUNE.trailLife * 1000) {
        samples.shift();
      }
      if (samples.length < 2 || reducedMotion) return;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.shadowColor = 'rgb(255 214 140 / 80%)';
      context.shadowBlur = 12;
      for (let index = 1; index < samples.length; index += 1) {
        const previous = samples[index - 1];
        const next = samples[index];
        if (!previous || !next) continue;
        const fade = Math.max(0, 1 - (now - next.at) / (TUNE.trailLife * 1000));
        const taper = index / samples.length;
        context.strokeStyle = `rgb(255 236 196 / ${String(0.08 + fade * taper * 0.8)})`;
        context.lineWidth = 0.6 + fade * taper * 9;
        context.beginPath();
        context.moveTo(previous.x, previous.y);
        context.lineTo(next.x, next.y);
        context.stroke();
      }
      context.shadowBlur = 0;
    };

    const hitTiles = (from: Point, to: Point) => {
      const stage = stageBox();
      for (const id of TILE_IDS) {
        if (struck.has(id)) continue;
        const node = tileRefs.current[id];
        if (!node) continue;
        const rect = node.getBoundingClientRect();
        const box = {
          left: rect.left - stage.left,
          top: rect.top - stage.top,
          right: rect.right - stage.left,
          bottom: rect.bottom - stage.top,
        };
        if (!segmentHitsBox(from, to, box, TUNE.hitPadding)) continue;
        struck.add(id);
        commitRef.current(strike(roundRef.current ?? createRound(), id, reducedMotion));
      }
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
      const damp = swinging ? 0.3 : 1;
      if (!reducedMotion) {
        for (const name of PLANES) {
          const node = planeRefs.current[name];
          if (!node) continue;
          const depth = DEPTH[name] * damp;
          node.style.transform = `translate3d(${String(-eased.x * 2 * depth)}px, ${String(-eased.y * depth)}px, 0)`;
        }
        const titleDepth = DEPTH.title * damp;
        title.style.transform = `translate(-50%, -50%) translate3d(${String(-eased.x * 2 * titleDepth)}px, ${String(-eased.y * titleDepth)}px, 0)`;
      }

      layoutEmblem();

      if (!reducedMotion) {
        const spun = tick(roundRef.current ?? createRound(), dt);
        roundRef.current = spun;
      }
      for (const id of TILE_IDS) {
        const node = tileRefs.current[id];
        const current = roundRef.current;
        if (node && current) {
          node.style.transform = `rotateY(${String(current.tiles[id].angle)}deg)`;
        }
      }

      if (swinging) {
        const t = Math.min(1, (now - swingStarted) / (TUNE.swingSeconds * 1000));
        const wind = t < 0.18 ? t / 0.18 : 0;
        const cut = t < 0.18 ? 0 : Math.sin(((t - 0.18) / 0.82) * Math.PI);
        grip.rotation = swingFrom - 16 * wind + TUNE.swingArc * cut;
        if (t >= 1) {
          swinging = false;
          grip.rotation = swingFrom;
        }
      }

      placeSword();
      const tip = bladeTip(
        { x: grip.x, y: grip.y },
        sword.offsetWidth,
        sword.offsetHeight,
        grip.rotation,
      );
      if (swinging) {
        if (lastTip) hitTiles(lastTip, tip);
        samples.push({ ...tip, at: now });
        if (samples.length > TUNE.trailSamples) samples.shift();
      }
      lastTip = swinging ? tip : null;
      drawTrails(now);
    };

    const beginSwing = () => {
      if (!readyRef.current || swinging) return;
      if (!equippedRef.current) {
        equippedRef.current = true;
        setEquipped(true);
      }
      swinging = true;
      swingFrom = grip.rotation;
      swingStarted = performance.now();
      struck.clear();
      lastTip = null;
    };
    beginSwingRef.current = beginSwing;

    const localPoint = (event: PointerEvent) => {
      const stage = stageBox();
      return { x: event.clientX - stage.left, y: event.clientY - stage.top };
    };

    const onPointerMove = (event: PointerEvent) => {
      const point = localPoint(event);
      pointer.x = point.x;
      pointer.y = point.y;
      pointer.seen = true;
      if (drag?.id !== event.pointerId) return;
      const distance = Math.hypot(point.x - drag.x, point.y - drag.y);
      if (distance > 8) drag.moved = true;
      const elapsed = Math.max(16, event.timeStamp - drag.at);
      const speed = (distance / elapsed) * 1000;
      if (equippedRef.current && drag.moved && speed > TUNE.flickSpeed) beginSwing();
      drag.x = point.x;
      drag.y = point.y;
      drag.at = event.timeStamp;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('button') && !target.closest(`.${styles.sword ?? 'sword'}`)) return;
      const point = localPoint(event);
      pointer.x = point.x;
      pointer.y = point.y;
      pointer.seen = true;
      let pickedUp = false;
      if (
        target.closest(`.${styles.sword ?? 'sword'}`) &&
        !equippedRef.current &&
        readyRef.current
      ) {
        equippedRef.current = true;
        setEquipped(true);
        pickedUp = true;
      }
      drag = {
        id: event.pointerId,
        x: point.x,
        y: point.y,
        at: event.timeStamp,
        moved: false,
        pickedUp,
      };
      if (event.pointerType !== 'mouse') world.setPointerCapture(event.pointerId);
    };

    const onPointerUp = (event: PointerEvent) => {
      if (drag?.id !== event.pointerId) return;
      const wasTap = !drag.moved;
      const pickedUp = drag.pickedUp;
      drag = null;
      if (world.hasPointerCapture(event.pointerId)) world.releasePointerCapture(event.pointerId);
      if (!pickedUp && equippedRef.current && wasTap && readyRef.current) beginSwing();
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !equippedRef.current) return;
      equippedRef.current = false;
      setEquipped(false);
      samples.length = 0;
    };

    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden) samples.length = 0;
    };

    world.addEventListener('pointermove', onPointerMove);
    world.addEventListener('pointerdown', onPointerDown);
    world.addEventListener('pointerup', onPointerUp);
    world.addEventListener('pointercancel', onPointerUp);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);

    const intro = gsap.timeline({
      onComplete: () => {
        readyRef.current = true;
        setReady(true);
      },
    });
    if (reducedMotion) {
      readyRef.current = true;
    } else {
      gsap.set(world, { opacity: 0 });
      gsap.set(scene, { scale: 1.08 });
      gsap.set([title, sword, emblem], { opacity: 0 });
      gsap.set(title, { scale: 0.97 });
      intro
        .to(world, { opacity: 1, duration: 0.8, ease: 'power2.out' })
        .to(scene, { scale: 1, duration: 4.2, ease: 'power1.inOut' }, 0)
        .to(title, { opacity: 1, scale: 1, duration: 1.3, ease: 'power2.out' }, 1.45)
        .fromTo(
          sheen,
          { backgroundPosition: '130% 0' },
          { backgroundPosition: '-30% 0', duration: 1.15, ease: 'power1.inOut' },
          1.65,
        )
        .to(emblem, { opacity: 1, duration: 0.8, ease: 'power2.out' }, 2.7)
        .to(sword, { opacity: 1, duration: 0.55, ease: 'power2.out' }, 3.55);
    }

    const stage = stageBox();
    grip.x = stage.width * 0.15;
    grip.y = stage.height - 128;
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      intro.kill();
      gsap.killTweensOf([world, scene, title, sheen, emblem, sword]);
      world.removeEventListener('pointermove', onPointerMove);
      world.removeEventListener('pointerdown', onPointerDown);
      world.removeEventListener('pointerup', onPointerUp);
      world.removeEventListener('pointercancel', onPointerUp);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      samples.length = 0;
      beginSwingRef.current = () => undefined;
    };
  }, [reducedMotion]);

  const activateTile = (id: TileId) => {
    if (!ready) return;
    commit(touch(roundRef.current ?? round, id, reducedMotion));
  };

  const art = {
    '--legend-sky': `url(${skyUrl})`,
    '--legend-mountains': `url(${mountainsUrl})`,
    '--legend-ridges': `url(${ridgesUrl})`,
    '--legend-valley': `url(${valleyUrl})`,
    '--legend-foreground': `url(${foregroundUrl})`,
    '--legend-title': `url(${titleUrl})`,
  } as CSSProperties;

  return (
    <div ref={worldRef} className={styles.world} style={art} data-solved={round.phase === 'solved'}>
      <div ref={sceneRef} className={styles.scene} aria-hidden="true">
        {PLANES.map((name) => (
          <div
            key={name}
            ref={(node) => {
              planeRefs.current[name] = node;
            }}
            className={`${styles.plane ?? ''} ${styles[name] ?? ''}`}
          />
        ))}
      </div>

      <div ref={titleRef} className={styles.titleWrap}>
        <img
          className={styles.title}
          src={titleUrl}
          alt="The Legend of HaunGo.net"
          draggable={false}
        />
        <div ref={sheenRef} className={styles.sheen} aria-hidden="true" />
      </div>

      <div ref={emblemRef} className={styles.emblem}>
        {TILE_IDS.map((id) => (
          <button
            key={id}
            ref={(node) => {
              tileRefs.current[id] = node;
            }}
            type="button"
            className={`${styles.tile ?? ''} ${styles[id] ?? ''}`}
            data-phase={round.tiles[id].phase}
            aria-label={tileLabel(id, round.tiles[id])}
            onClick={() => {
              activateTile(id);
            }}
          >
            <img src={CRYSTALS[id]} alt="" draggable={false} />
          </button>
        ))}
      </div>

      <canvas ref={canvasRef} className={styles.trails} aria-hidden="true" />

      <button
        ref={swordRef}
        type="button"
        className={styles.sword}
        aria-pressed={equipped}
        aria-label={
          equipped ? 'Swing the sword. Press Escape to put it down.' : 'Pick up the sword'
        }
        onClick={() => {
          if (ready && !equipped) setEquipped(true);
        }}
        onKeyDown={(event) => {
          if (!equipped) return;
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            beginSwingRef.current();
          }
        }}
      >
        <img src={swordUrl} alt="" draggable={false} />
      </button>

      {round.phase === 'solved' && (
        <img className={styles.chest} src={chestUrl} alt="A closed treasure chest" />
      )}

      <p className={styles.hint} aria-hidden="true">
        {round.phase === 'solved'
          ? 'The emblem is whole.'
          : equipped
            ? 'Swing through a crystal to stop it. Escape puts the sword down.'
            : 'Pick up the sword, or touch a crystal to begin.'}
      </p>
      <p className="sr-only" role="status" data-legend-status="">
        {status}
      </p>
    </div>
  );
}
