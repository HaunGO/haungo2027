import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import flowUrl from './assets/gilded-flow.png';
import masterUrl from './assets/gilded-master.webp';
import { ARTWORK, createEntrance, initialEntrance } from './entrance';
import { createFlowRenderer } from './flowRenderer';
import { followLight, initialLight } from './light';
import { createSparkles } from './sparkles';
import styles from './experiment.module.css';

/** A slow or failed download shows the finished still rather than an empty stage. */
const LOAD_LIMIT_MS = 5000;

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Plays the pour on a canvas appended to `host`, then lets the pointer light it. Returns its cleanup. */
function playEntrance(host: HTMLElement, onDone: () => void): () => void {
  let active = true;
  let release: (() => void) | undefined;
  const finish = () => {
    if (active) onDone();
  };
  const limit = window.setTimeout(() => {
    finish();
    active = false;
  }, LOAD_LIMIT_MS);

  const start = ([art, flow]: [HTMLImageElement, HTMLImageElement]) => {
    window.clearTimeout(limit);
    if (!active) return;
    const canvas = document.createElement('canvas');
    canvas.className = styles.canvas ?? '';
    canvas.width = ARTWORK.width;
    canvas.height = ARTWORK.height;
    const renderer = createFlowRenderer(canvas, art, flow);
    if (!renderer) {
      finish();
      return;
    }

    const state = { ...initialEntrance(), ...initialLight() };
    let stale = false;
    const invalidate = () => {
      stale = true;
    };
    const sparkles = createSparkles(art, host, state, invalidate);
    const draw = () => {
      renderer.draw(state, sparkles.uniforms);
    };
    host.append(canvas);
    draw();

    let stopLight: (() => void) | undefined;
    // The light and every flare animate separately, but share one draw per frame.
    const drawIfStale = () => {
      if (!stale) return;
      stale = false;
      draw();
      // The canvas stands in for the still only while there is light on it.
      host.toggleAttribute('data-lit', state.lightStrength > 0 || sparkles.active());
    };
    const timeline = createEntrance(state, {
      onUpdate: draw,
      onComplete: () => {
        finish();
        gsap.ticker.add(drawIfStale);
        stopLight = followLight(host.parentElement ?? host, host, state, () => {
          sparkles.catchLight();
          invalidate();
        });
        sparkles.finale();
      },
    });
    const stop = () => {
      timeline.kill();
      stopLight?.();
      sparkles.destroy();
      gsap.ticker.remove(drawIfStale);
      host.removeAttribute('data-lit');
    };
    const onLost = () => {
      stop();
      finish();
    };
    canvas.addEventListener('webglcontextlost', onLost);

    release = () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      stop();
      renderer.destroy();
      canvas.remove();
    };
  };

  Promise.all([loadImage(masterUrl), loadImage(flowUrl)])
    .then(start)
    .catch(finish);

  return () => {
    active = false;
    window.clearTimeout(limit);
    release?.();
  };
}

/** The approved gilded sculpture, poured into place, left as the exact still, and lit by the pointer. */
export function GildedStage({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const settled = reducedMotion || done;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion) return;
    return playEntrance(host, () => {
      setDone(true);
    });
  }, [reducedMotion]);

  return (
    <div className={styles.world}>
      <div
        ref={hostRef}
        className={styles.stage}
        data-settled={settled}
        role="img"
        aria-label="HAUNGO.net, ornate gold wordmark."
      >
        <img className={styles.still} src={masterUrl} alt="" />
      </div>
    </div>
  );
}
