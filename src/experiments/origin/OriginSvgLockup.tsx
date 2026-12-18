import { useLayoutEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvg from './assets/lockup-letters.svg?raw';
import { createAssemblyTimeline } from './gsap/assembly';
import { attachOriginFusion, type FusionControls } from './gsap/fusion';
import { attachOriginGoo, type GooControls } from './gsap/goo';
import { LETTER_ORDER, SVG_ASSEMBLY_MOTION } from './letterLayout';
import styles from './origin.module.css';

function letterNodes(svg: SVGSVGElement) {
  return LETTER_ORDER.map((id) => {
    const node = svg.querySelector<SVGPathElement>(`.origin-letter[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter path ${id}`);
    return node;
  });
}

/** Font-independent Georgia paths: assembly, pointer-triggered goo, and fusion warp. */
export function OriginSvgLockup({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fusionRef = useRef<FusionControls | null>(null);
  const gooRef = useRef<GooControls | null>(null);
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

      fusionRef.current?.destroy();
      fusionRef.current = null;
      gooRef.current?.destroy();
      gooRef.current = null;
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

      const goo = reducedMotion ? null : attachOriginGoo(svg);
      gooRef.current = goo;
      let live = false;

      let pointerFrame = 0;
      let pointerX = 0;
      let pointerY = 0;
      const onPointerMove = (event: PointerEvent) => {
        if (!live) return;
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (pointerFrame) return;
        pointerFrame = requestAnimationFrame(() => {
          pointerFrame = 0;
          if (!live) return;
          goo?.move(pointerX, pointerY);
        });
      };
      const onPointerEnd = (event: PointerEvent) => {
        if (event.pointerType === 'touch') goo?.rest();
      };
      const onPointerOut = (event: PointerEvent) => {
        if (event.relatedTarget === null) goo?.rest();
      };

      if (goo) {
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerEnd);
        window.addEventListener('pointercancel', onPointerEnd);
        window.addEventListener('pointerout', onPointerOut);
      }

      const setLettersLive = (enabled: boolean) => {
        live = enabled;
        if (!enabled) goo?.rest();
      };

      fusionRef.current = attachOriginFusion(svg, letters, reducedMotion, setLettersLive);

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, opacity: 1 });
        markSettled();
        live = true;
      } else {
        gsap.set(letters, { opacity: 0 });
        createAssemblyTimeline(
          letters,
          () => {
            markSettled();
            live = true;
          },
          SVG_ASSEMBLY_MOTION,
        );
      }

      return () => {
        if (pointerFrame) cancelAnimationFrame(pointerFrame);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerEnd);
        window.removeEventListener('pointercancel', onPointerEnd);
        window.removeEventListener('pointerout', onPointerOut);
        fusionRef.current?.destroy();
        fusionRef.current = null;
        gooRef.current?.destroy();
        gooRef.current = null;
      };
    },
    { scope: hostRef, dependencies: [ready, reducedMotion] },
  );

  return <div ref={hostRef} className={styles.mark} role="img" aria-label="HaunGo.net" />;
}
