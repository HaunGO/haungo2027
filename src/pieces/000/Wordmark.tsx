import { useLayoutEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import markSvg from './assets/wordmark-letters.svg?raw';
import { createIntroTimeline, INTRO } from './gsap/intro';
import { createSheenSweep, type SheenSweep } from './gsap/sheen';
import { createLetterScrub, progressFromPointer, type LetterScrub } from './gsap/scrub';
import { applySlide } from './gsap/slide';
import { fitOpenGap, openOffsets, type LetterBox } from './layout';
import { LETTER_ORDER, WORD_ORDER, type LetterId } from './letterOrder';
import styles from './start.module.css';

const SHAPE_ID = 'start-shape';

function letterNodes(svg: SVGSVGElement) {
  return LETTER_ORDER.map((id) => {
    const node = svg.querySelector<SVGPathElement>(`.letter[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter path ${id}`);
    return node;
  });
}

function letterBoxes(letters: readonly SVGPathElement[]): Record<LetterId, LetterBox> {
  return Object.fromEntries(
    LETTER_ORDER.map((id, index) => {
      const box = letters[index]?.getBBox();
      if (!box) throw new Error(`Missing letter box ${id}`);
      return [id, { x: box.x, y: box.y, width: box.width, height: box.height }];
    }),
  ) as Record<LetterId, LetterBox>;
}

/** One path from the same letter commands, so the settled mark registers with the letters. */
function mountShape(svg: SVGSVGElement, letters: readonly SVGPathElement[]): SVGPathElement {
  svg.querySelector(`#${SHAPE_ID}`)?.remove();
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  shape.id = SHAPE_ID;
  shape.setAttribute('fill-rule', 'nonzero');
  shape.setAttribute('d', letters.map((letter) => letter.getAttribute('d') ?? '').join(' '));
  shape.setAttribute('visibility', 'hidden');
  svg.appendChild(shape);
  return shape;
}

function showShape(svg: SVGSVGElement, shape: SVGPathElement) {
  svg.querySelector('#wordmark')?.setAttribute('visibility', 'hidden');
  shape.setAttribute('visibility', 'visible');
}

function showLetters(svg: SVGSVGElement, shape: SVGPathElement) {
  svg.querySelector('#wordmark')?.removeAttribute('visibility');
  shape.setAttribute('visibility', 'hidden');
  svg.querySelector('[data-sheen]')?.setAttribute('visibility', 'hidden');
}

/** Georgia wordmark: spoken words fade in, letters gather, then the mark becomes one shape. */
export function Wordmark({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const sheenRef = useRef<SheenSweep | null>(null);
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

      sheenRef.current?.destroy();
      sheenRef.current = null;
      delete host.dataset.settled;

      const letters = letterNodes(svg);
      const byId = Object.fromEntries(
        LETTER_ORDER.map((id, index) => [id, letters[index]]),
      ) as Record<LetterId, SVGPathElement>;
      const shape = mountShape(svg, letters);
      gsap.set(letters, {
        x: 0,
        y: 0,
        opacity: 1,
        transformOrigin: '50% 50%',
        transformBox: 'fill-box',
      });
      svg.querySelector('#wordmark')?.removeAttribute('visibility');
      svg.querySelector('#net')?.removeAttribute('transform');

      const markSettled = () => {
        gsap.set(letters, { x: 0, y: 0, opacity: 1 });
        gsap.set(svg, { scale: 1 });
        showShape(svg, shape);
        host.dataset.settled = 'true';
      };

      if (reducedMotion) {
        markSettled();
        return;
      }

      const boxes = letterBoxes(letters);
      const svgWidth = svg.getBoundingClientRect().width || 1;
      const viewWidth = svg.viewBox.baseVal.width || 1;
      const stageWidth = host.parentElement?.clientWidth ?? window.innerWidth;
      const maxUser = (stageWidth * 0.9) / (svgWidth / viewWidth);
      const gap = fitOpenGap(boxes, maxUser);
      const offsets = openOffsets(boxes, gap);
      const poses = letters.map((letter, index) => {
        const id = LETTER_ORDER[index];
        const start = id ? offsets[id] : { x: 0, y: 0 };
        gsap.set(letter, { y: INTRO.fadeRise, opacity: 0 });
        return { letter, openX: start.x, openY: start.y };
      });
      applySlide(poses, 1);
      const openBounds = letters.map((letter) => letter.getBoundingClientRect());
      const openWidth =
        Math.max(...openBounds.map((box) => box.right)) -
        Math.min(...openBounds.map((box) => box.left));
      const openScale = openWidth > stageWidth * 0.92 ? (stageWidth * 0.92) / openWidth : 1;
      gsap.set(svg, { scale: openScale, transformOrigin: '50% 50%' });

      const words = WORD_ORDER.map((word) => ({
        letters: word.letters.map((id) => byId[id]),
      }));
      const sheen = createSheenSweep(svg, [shape]);
      sheenRef.current = sheen;
      const scene = host.parentElement ?? host;
      delete scene.dataset.live;
      let scrub: LetterScrub | null = null;
      let interactive = false;
      let shaped = false;
      let pointerX = window.innerWidth / 2;
      let pointerY = window.innerHeight / 2;
      let settleCall: gsap.core.Tween | null = null;

      const finishShape = () => {
        if (shaped) return;
        shaped = true;
        scrub?.setAmount(0);
        showShape(svg, shape);
        sheen.timeline.play(0);
        settleCall?.kill();
        settleCall = gsap.delayedCall(sheen.timeline.duration(), markSettled);
      };

      const pointerAmount = () =>
        1 - progressFromPointer(pointerX, pointerY, window.innerWidth, window.innerHeight);

      const scrubTo = (event: PointerEvent) => {
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (!interactive || !scrub) return;
        const amount = pointerAmount();
        if (amount <= 0 && scrub.amount() <= 0) {
          finishShape();
          return;
        }
        scene.dataset.touched = 'true';
        shaped = false;
        settleCall?.kill();
        sheen.timeline.pause(0);
        showLetters(svg, shape);
        delete host.dataset.settled;
        scrub.follow(amount, () => {
          if (pointerAmount() <= 0) finishShape();
        });
      };

      const onPointerMove = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse' && event.buttons === 0) return;
        scrubTo(event);
      };

      const onPointerDown = (event: PointerEvent) => {
        if (event.pointerType === 'mouse') return;
        scrubTo(event);
      };

      const timeline = createIntroTimeline(words, poses, svg, openScale, () => {
        scrub = createLetterScrub(poses, svg, openScale);
        scrub.setAmount(0);
        interactive = true;
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerdown', onPointerDown);
        scene.dataset.live = 'true';
        finishShape();
      });
      return () => {
        interactive = false;
        delete scene.dataset.live;
        delete scene.dataset.touched;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        settleCall?.kill();
        timeline.kill();
        scrub?.destroy();
        sheen.destroy();
        sheenRef.current = null;
      };
    },
    { scope: hostRef, dependencies: [ready, reducedMotion] },
  );

  return <div ref={hostRef} className={styles.mark} role="img" aria-label="HaunGo.net" />;
}
