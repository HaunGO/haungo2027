import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { useReducedMotion } from '../app/preferences';

gsap.registerPlugin(Draggable);

const SAMPLE = `import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

gsap.registerPlugin(Draggable);

Draggable.create(target, {
  type: 'x,y',
  onRelease() {
    gsap.to(target, {
      x: 0,
      y: 0,
      duration: 0.85,
      ease: 'elastic.out(1, 0.62)',
    });
  },
});`;

/** Living GSAP specimen: draggable tile with elastic snap (same API family as Origin). */
export default function GsapMotionLab() {
  const stageRef = useRef<HTMLDivElement>(null);
  const tileRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();
  const [overshoot, setOvershoot] = useState(0.62);

  useGSAP(
    () => {
      const tile = tileRef.current;
      const stage = stageRef.current;
      if (!tile || !stage) return;

      gsap.set(tile, { x: reducedMotion ? 48 : 0, opacity: reducedMotion ? 1 : 0 });
      if (!reducedMotion) {
        gsap.to(tile, {
          x: 48,
          opacity: 1,
          duration: 0.9,
          ease: `elastic.out(1, ${String(overshoot)})`,
        });
      }

      const drag = Draggable.create(tile, {
        type: 'x,y',
        bounds: stage,
        inertia: false,
        onRelease() {
          gsap.to(tile, {
            x: 48,
            y: 0,
            duration: reducedMotion ? 0 : 0.85,
            ease: reducedMotion ? 'none' : `elastic.out(1, ${String(overshoot)})`,
          });
        },
      })[0];

      return () => {
        drag?.kill();
      };
    },
    { scope: stageRef, dependencies: [reducedMotion, overshoot] },
  );

  const replay = () => {
    const tile = tileRef.current;
    if (!tile || reducedMotion) {
      gsap.set(tile, { x: 48, y: 0 });
      return;
    }
    gsap.fromTo(
      tile,
      { x: -32, y: -24, opacity: 0 },
      { x: 48, y: 0, opacity: 1, duration: 0.9, ease: `elastic.out(1, ${String(overshoot)})` },
    );
  };

  return (
    <div className="mt-m rounded-xl border border-line bg-raised p-m">
      <p className="max-w-[40rem] text-small text-muted">
        GSAP interaction specimen: <code className="font-mono">Draggable</code> with an elastic{' '}
        <code className="font-mono">gsap.to</code> snap. Origin uses the same plugins for assembly
        and letter pull. See <code className="font-mono">docs/GSAP.md</code>.
      </p>

      <div
        ref={stageRef}
        className="relative mt-s h-28 overflow-hidden rounded-lg border border-line bg-paper"
        aria-hidden
      >
        <button
          ref={tileRef}
          type="button"
          className="absolute top-1/2 left-0 -translate-y-1/2 rounded-md border border-line bg-ink px-s py-xs font-mono text-small text-paper touch-none"
          tabIndex={-1}
        >
          drag
        </button>
      </div>

      <div className="mt-s flex flex-wrap items-center gap-s">
        <label className="flex items-center gap-xs text-small">
          <span className="text-muted">Elastic overshoot</span>
          <input
            type="range"
            min={0.35}
            max={1}
            step={0.01}
            value={overshoot}
            onChange={(event) => {
              setOvershoot(Number(event.target.value));
            }}
          />
          <span className="w-8 font-mono">{overshoot.toFixed(2)}</span>
        </label>
        <button type="button" className="hg-button" onClick={replay}>
          Replay tween
        </button>
      </div>

      <pre className="mt-m overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-paper p-s font-mono text-small text-muted">
        {SAMPLE}
      </pre>
    </div>
  );
}
