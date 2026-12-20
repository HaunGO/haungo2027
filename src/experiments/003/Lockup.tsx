import { useLayoutEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvg from './assets/lockup-letters.svg?raw';
import { createAssemblyTimeline } from './gsap/assembly';
import { attachOriginFusion, type FusionControls } from './gsap/fusion';
import { attachPixelation, type PixelControls } from './gsap/pixels';
import { LETTER_ORDER, SVG_ASSEMBLY_MOTION } from './letterLayout';
import styles from './experiment.module.css';

function letterNodes(svg: SVGSVGElement) {
  return LETTER_ORDER.map((id) => {
    const node = svg.querySelector<SVGPathElement>(`.origin-letter[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter path ${id}`);
    return node;
  });
}

/** Font-independent Georgia paths: assembly, pointer-triggered pixelation, and fusion warp. */
export function Lockup({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fusionRef = useRef<FusionControls | null>(null);
  const pixelsRef = useRef<PixelControls | null>(null);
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
      pixelsRef.current?.destroy();
      pixelsRef.current = null;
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

      const pixels = reducedMotion ? null : attachPixelation(host, svg);
      pixelsRef.current = pixels;
      let live = false;

      let pointerFrame = 0;
      let pointerX = 0;
      let pointerY = 0;
      let pointerType = 'mouse';
      const onPointerMove = (event: PointerEvent) => {
        if (!live) return;
        pointerX = event.clientX;
        pointerY = event.clientY;
        pointerType = event.pointerType;
        if (pointerFrame) return;
        pointerFrame = requestAnimationFrame(() => {
          pointerFrame = 0;
          if (!live) return;
          pixels?.move(pointerX, pointerY, pointerType);
        });
      };
      const onPointerEnd = (event: PointerEvent) => {
        if (event.pointerType === 'touch') pixels?.rest();
      };
      const onPointerOut = (event: PointerEvent) => {
        if (event.relatedTarget === null) pixels?.rest();
      };

      if (pixels) {
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerEnd);
        window.addEventListener('pointercancel', onPointerEnd);
        window.addEventListener('pointerout', onPointerOut);
      }

      const setLettersLive = (enabled: boolean) => {
        live = enabled;
        if (!enabled) pixels?.rest();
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
        pixelsRef.current?.destroy();
        pixelsRef.current = null;
      };
    },
    { scope: hostRef, dependencies: [ready, reducedMotion] },
  );

  return <div ref={hostRef} className={styles.mark} role="img" aria-label="HaunGo.net" />;
}
