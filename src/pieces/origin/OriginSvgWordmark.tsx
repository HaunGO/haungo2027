import { useLayoutEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvg from './assets/wordmark-letters.svg?raw';
import { createAssemblyTimeline } from './gsap/assembly';
import { createLetterDraggers, type LetterDraggers } from './gsap/drag';
import { attachOriginFusion, type FusionControls } from './gsap/fusion';
import { registerOriginGsap } from './gsap/register';
import { LETTER_ORDER, SVG_ASSEMBLY_MOTION } from './letterLayout';
import styles from './origin.module.css';

registerOriginGsap();

function letterNodes(svg: SVGSVGElement) {
  return LETTER_ORDER.map((id) => {
    const node = svg.querySelector<SVGPathElement>(`.origin-letter[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter path ${id}`);
    return node;
  });
}

/** Font-independent Georgia paths: assembly, drag, neighbor pull, and fusion warp. */
export function OriginSvgWordmark({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggersRef = useRef<LetterDraggers | null>(null);
  const fusionRef = useRef<FusionControls | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = markSvg;
    const svg = host.querySelector('svg');
    if (!svg) return;
    svgRef.current = svg;
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
    const svgClass = styles.markSvg;
    if (svgClass) svg.classList.add(svgClass);
    delete host.dataset.settled;
    setReady(true);
  }, []);

  useGSAP(
    () => {
      const host = hostRef.current;
      const svg = svgRef.current;
      if (!host || !svg || !ready) return;

      draggersRef.current?.kill();
      draggersRef.current = null;
      fusionRef.current?.destroy();
      fusionRef.current = null;
      delete host.dataset.settled;

      const letters = letterNodes(svg);
      gsap.set(letters, {
        transformOrigin: '50% 50%',
        transformBox: 'fill-box',
      });

      const markSettled = () => {
        gsap.set(letters, { x: 0, y: 0, rotation: 0 });
        host.dataset.settled = 'true';
      };

      const enableDrag = () => {
        draggersRef.current?.kill();
        draggersRef.current = createLetterDraggers(letters);
        markSettled();
      };

      const setDragEnabled = (enabled: boolean) => {
        draggersRef.current?.instances.forEach((drag) => {
          if (enabled) drag.enable();
          else drag.disable();
        });
      };

      fusionRef.current = attachOriginFusion(svg, letters, reducedMotion, setDragEnabled);

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, opacity: 1 });
        enableDrag();
        return;
      }

      gsap.set(letters, { opacity: 0 });
      createAssemblyTimeline(letters, enableDrag, SVG_ASSEMBLY_MOTION);

      return () => {
        fusionRef.current?.destroy();
        fusionRef.current = null;
        draggersRef.current?.kill();
        draggersRef.current = null;
      };
    },
    { scope: hostRef, dependencies: [ready, reducedMotion] },
  );

  return <div ref={hostRef} className={styles.mark} role="img" aria-label="HaunGo.net" />;
}
