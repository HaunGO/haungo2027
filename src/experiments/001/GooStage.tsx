import { useLayoutEffect, useRef } from 'react';
import markSvg from './assets/lockup-letters.svg?raw';
import { createEngine, type Engine } from './engine';
import styles from './experiment.module.css';

/**
 * Replay unmounts this stage and mounts a new one in the same commit. The outgoing engine waits
 * here for that moment, so the goo balls up from whatever shape it is in instead of cutting to a
 * fresh start. Any other unmount leaves it unclaimed, and it is destroyed.
 */
let waiting: Engine | null = null;

function release(engine: Engine): void {
  engine.detach();
  waiting = engine;
  setTimeout(() => {
    if (waiting !== engine) return;
    waiting = null;
    engine.destroy();
  });
}

/** The drawn lockup, with a canvas of warm wax over it when motion is welcome. */
export function GooStage({ reducedMotion }: { reducedMotion: boolean }) {
  const worldRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const world = worldRef.current;
    const svg = world?.querySelector('svg');
    if (!world || !svg || reducedMotion) return;
    const engine = waiting ?? createEngine(svg);
    waiting = null;
    if (!engine) return;
    engine.attach(world, svg);
    return () => {
      release(engine);
    };
  }, [reducedMotion]);

  return (
    <div ref={worldRef} className={styles.world}>
      <div className={styles.mark}>
        <div role="img" aria-label="HaunGo.net" dangerouslySetInnerHTML={{ __html: markSvg }} />
        <p className={styles.hint}>Drag to stretch the goo.</p>
      </div>
    </div>
  );
}
