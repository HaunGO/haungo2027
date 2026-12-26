import { useLayoutEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvg from './assets/lockup-letters.svg?raw';
import { createAssemblyTimeline } from './gsap/assembly';
import { createLetterDraggers, type LetterDraggers } from './gsap/drag';
import { attachOriginFusion, type FusionControls } from './gsap/fusion';
import { attachLetterMagnet, type LetterMagnet } from './gsap/magnet';
import { registerOriginGsap } from './gsap/register';
import { LETTER_ORDER, SVG_ASSEMBLY_MOTION } from './letterLayout';
import {
  MAGNET_GOLD,
  MAGNET_GOLD_FILL,
  MAGNET_GOLD_FILL_ID,
  MAGNET_GOLD_LAYER_ID,
  MAGNET_LIGHT_ID,
  MAGNET_METAL_FILTER,
  MAGNET_METAL_FILTER_ID,
  MAGNET_SHEEN_ID,
  MAGNET_SHEEN_LAYER_ID,
} from './magnet';
import styles from './experiment.module.css';

registerOriginGsap();

function letterNodes(svg: SVGSVGElement) {
  return LETTER_ORDER.map((id) => {
    const node = svg.querySelector<SVGPathElement>(`.origin-letter[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter path ${id}`);
    return node;
  });
}

function cloneGlyph(
  letter: SVGPathElement,
  className: string,
  dataKey: 'goldFor' | 'sheenFor' | 'extrudeFor',
  fill: string,
): SVGPathElement {
  const clone = letter.cloneNode(true) as SVGPathElement;
  clone.removeAttribute('class');
  clone.removeAttribute('data-letter');
  clone.classList.add(className);
  clone.dataset[dataKey] = letter.dataset.letter ?? '';
  clone.setAttribute('fill', fill);
  clone.setAttribute('opacity', '0');
  clone.style.transformBox = 'fill-box';
  clone.style.transformOrigin = '50% 50%';
  return clone;
}

function overlayLayer(svg: SVGSVGElement, id: string): SVGGElement {
  const layer = document.createElementNS(svg.namespaceURI, 'g') as SVGGElement;
  layer.setAttribute('id', id);
  layer.setAttribute('aria-hidden', 'true');
  layer.setAttribute('pointer-events', 'none');
  return layer;
}

/** Metallic gold overlay and a pointer-driven sheen band. Letters stay ivory. */
function attachGoldStage(svg: SVGSVGElement): void {
  if (svg.querySelector(`#${MAGNET_GOLD_FILL_ID}`)) return;
  const defs =
    svg.querySelector('defs') ??
    svg.insertBefore(document.createElementNS(svg.namespaceURI, 'defs'), svg.firstChild);
  defs.insertAdjacentHTML(
    'beforeend',
    `<linearGradient id="${MAGNET_GOLD_FILL_ID}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${MAGNET_GOLD.lip}"/>
      <stop offset="7%" stop-color="${MAGNET_GOLD.crown}"/>
      <stop offset="24%" stop-color="${MAGNET_GOLD.face}"/>
      <stop offset="42%" stop-color="${MAGNET_GOLD.mid}"/>
      <stop offset="50%" stop-color="${MAGNET_GOLD.band}"/>
      <stop offset="58%" stop-color="${MAGNET_GOLD.bounce}"/>
      <stop offset="76%" stop-color="${MAGNET_GOLD.floor}"/>
      <stop offset="90%" stop-color="${MAGNET_GOLD.crown}"/>
      <stop offset="100%" stop-color="${MAGNET_GOLD.rim}"/>
    </linearGradient>
    <linearGradient id="${MAGNET_SHEEN_ID}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="104" y2="0">
      <stop offset="0%" stop-color="${MAGNET_GOLD.sheen}" stop-opacity="0"/>
      <stop offset="32%" stop-color="${MAGNET_GOLD.sheen}" stop-opacity="0.18"/>
      <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="68%" stop-color="${MAGNET_GOLD.sheen}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${MAGNET_GOLD.sheen}" stop-opacity="0"/>
    </linearGradient>
    <filter id="${MAGNET_METAL_FILTER_ID}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="-24" y="-24" width="483" height="231" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="0.85" result="blur"/>
      <feSpecularLighting in="blur" surfaceScale="3.6" specularConstant="0.92" specularExponent="26" lighting-color="${MAGNET_GOLD.light}" result="spec">
        <fePointLight id="${MAGNET_LIGHT_ID}" x="210" y="28" z="78"/>
      </feSpecularLighting>
      <feComposite in="spec" in2="SourceAlpha" operator="in" result="specCut"/>
      <feComposite in="SourceGraphic" in2="specCut" operator="arithmetic" k1="0" k2="1" k3="0.46" k4="0"/>
    </filter>`,
  );

  const goldLayer = overlayLayer(svg, MAGNET_GOLD_LAYER_ID);
  const sheenLayer = overlayLayer(svg, MAGNET_SHEEN_LAYER_ID);
  for (const letter of svg.querySelectorAll<SVGPathElement>('.origin-letter')) {
    goldLayer.appendChild(cloneGlyph(letter, 'untitled-extrude', 'extrudeFor', MAGNET_GOLD.bevel));
    const gold = cloneGlyph(letter, 'untitled-gold', 'goldFor', MAGNET_GOLD_FILL);
    gold.setAttribute('stroke', MAGNET_GOLD.bevel);
    gold.setAttribute('stroke-width', '1.15');
    gold.setAttribute('paint-order', 'stroke fill');
    gold.setAttribute('filter', MAGNET_METAL_FILTER);
    goldLayer.appendChild(gold);
    sheenLayer.appendChild(
      cloneGlyph(letter, 'untitled-sheen', 'sheenFor', `url(#${MAGNET_SHEEN_ID})`),
    );
  }
  svg.appendChild(goldLayer);
  svg.appendChild(sheenLayer);
}

/** Georgia paths with assembly, drag, neighbor pull, and fusion. */
export function Lockup({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggersRef = useRef<LetterDraggers | null>(null);
  const fusionRef = useRef<FusionControls | null>(null);
  const magnetRef = useRef<LetterMagnet | null>(null);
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
    attachGoldStage(svg);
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
      magnetRef.current?.destroy();
      magnetRef.current = null;
      delete host.dataset.settled;

      const letters = letterNodes(svg);
      gsap.set(letters, {
        transformOrigin: '50% 50%',
        transformBox: 'fill-box',
      });

      const markSettled = () => {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 });
        host.dataset.settled = 'true';
      };

      const enableDrag = () => {
        draggersRef.current?.kill();
        draggersRef.current = createLetterDraggers(letters);
        markSettled();
        if (!reducedMotion) {
          magnetRef.current?.destroy();
          magnetRef.current = attachLetterMagnet(svg, letters, () => {
            return (
              svg.dataset.mode === 'fusion' ||
              letters.some((letter) => letter.getAttribute('data-dragging') === 'true')
            );
          });
        }
      };

      const setDragEnabled = (enabled: boolean) => {
        draggersRef.current?.instances.forEach((drag) => {
          if (enabled) drag.enable();
          else drag.disable();
        });
        if (enabled) magnetRef.current?.resume();
        else magnetRef.current?.pause();
      };

      fusionRef.current = attachOriginFusion(svg, letters, reducedMotion, setDragEnabled);

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, opacity: 1 });
        enableDrag();
      } else {
        gsap.set(letters, { opacity: 0 });
        createAssemblyTimeline(letters, enableDrag, SVG_ASSEMBLY_MOTION);
      }

      return () => {
        fusionRef.current?.destroy();
        fusionRef.current = null;
        magnetRef.current?.destroy();
        magnetRef.current = null;
        draggersRef.current?.kill();
        draggersRef.current = null;
      };
    },
    { scope: hostRef, dependencies: [ready, reducedMotion] },
  );

  return <div ref={hostRef} className={styles.mark} role="img" aria-label="HaunGo.net" />;
}
