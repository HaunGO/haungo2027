import { useLayoutEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvg from './assets/lockup-mark.svg?raw';
import { createAssemblyTimeline } from './gsap/assembly';
import { createLetterDraggers, type LetterDraggers } from './gsap/drag';
import { registerOriginGsap } from './gsap/register';
import { LETTER_ORDER } from './letterLayout';
import styles from './origin.module.css';

registerOriginGsap();

function letterNodes(svg: SVGSVGElement) {
  return LETTER_ORDER.map((id) => {
    const node = svg.querySelector<SVGGElement>(`.origin-letter[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter group ${id}`);
    return node;
  });
}

/** SVG lockup: one clipped silhouette per glyph, GSAP assembly and drag with paint-order lift. */
export function OriginSvgLockup({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggersRef = useRef<LetterDraggers | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = markSvg;
    const svg = host.querySelector('svg');
    if (!svg) return;
    svgRef.current = svg;
    const svgClass = styles.markSvg;
    if (svgClass) svg.classList.add(svgClass);
    delete svg.dataset.settled;
    setReady(true);
  }, []);

  useGSAP(
    () => {
      const svg = svgRef.current;
      if (!svg || !ready) return;

      draggersRef.current?.kill();
      draggersRef.current = null;

      const letters = letterNodes(svg);
      const paintStack = svg.querySelector('#origin-letters');
      if (!paintStack) throw new Error('Missing #origin-letters');

      gsap.set(letters, {
        transformOrigin: '50% 50%',
        transformBox: 'fill-box',
      });

      const markSettled = () => {
        gsap.set(letters, { clearProps: 'transform' });
        svg.dataset.settled = 'true';
      };

      const enableDrag = () => {
        draggersRef.current?.kill();
        draggersRef.current = createLetterDraggers(letters, { paintStack });
        markSettled();
      };

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, opacity: 1 });
        enableDrag();
        return;
      }

      delete svg.dataset.settled;
      gsap.set(letters, { opacity: 0 });
      createAssemblyTimeline(letters, enableDrag);
    },
    { scope: hostRef, dependencies: [ready, reducedMotion] },
  );

  return <div ref={hostRef} className={styles.mark} />;
}
