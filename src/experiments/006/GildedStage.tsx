import { useEffect, useRef, useState } from 'react';
import flowUrl from './assets/gilded-flow.png';
import masterUrl from './assets/gilded-master.webp';
import { ARTWORK, createEntrance, initialEntrance } from './entrance';
import { createFlowRenderer } from './flowRenderer';
import styles from './experiment.module.css';

/** A slow or failed download shows the finished still rather than an empty stage. */
const LOAD_LIMIT_MS = 5000;

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Plays the pour on a canvas appended to `host`. Returns its cleanup. */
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

    const state = initialEntrance();
    const draw = () => {
      renderer.draw(state);
    };
    host.append(canvas);
    draw();
    const timeline = createEntrance(state, { onUpdate: draw, onComplete: finish });
    canvas.addEventListener('webglcontextlost', finish);

    release = () => {
      canvas.removeEventListener('webglcontextlost', finish);
      timeline.kill();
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

/** The approved gilded sculpture, poured into place and then left as the exact still. */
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
