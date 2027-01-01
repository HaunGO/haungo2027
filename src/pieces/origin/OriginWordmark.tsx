import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import markSvg from './assets/wordmark-mark.svg?raw';
import { ASSEMBLY_START, LETTER_ORDER, type LetterId } from './letterLayout';
import styles from './origin.module.css';

gsap.registerPlugin(Draggable);

const ELASTIC = 'elastic.out(1, 0.62)';
const FADE = 0.38;

type Mode = 'letters' | 'fusion';

function letterNodes(svg: SVGSVGElement) {
  return LETTER_ORDER.map((id) => {
    const node = svg.querySelector<SVGGElement>(`.origin-letter[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter group ${id}`);
    return node;
  });
}

function neighborPull(
  dragged: LetterId,
  offset: { x: number; y: number },
  letter: LetterId,
): { x: number; y: number } {
  const i = LETTER_ORDER.indexOf(dragged);
  const j = LETTER_ORDER.indexOf(letter);
  const distance = Math.abs(i - j);
  if (distance === 0) return offset;
  const falloff = distance === 1 ? 0.45 : distance === 2 ? 0.22 : 0.1;
  return { x: offset.x * falloff, y: offset.y * falloff };
}

export function OriginWordmark({ reducedMotion }: { reducedMotion: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const modeRef = useRef<Mode>('letters');
  const draggers = useRef<Draggable[]>([]);
  const context = useRef<gsap.Context | null>(null);
  const [ready, setReady] = useState(reducedMotion);

  const setMode = (next: Mode) => {
    const svg = svgRef.current;
    if (!svg || next === modeRef.current) return;
    modeRef.current = next;
    const fusion = svg.querySelector<SVGGElement>('#origin-fusion');
    const letters = letterNodes(svg);
    if (!fusion) return;
    if (next === 'fusion') {
      draggers.current.forEach((d) => d.disable());
      gsap.to(letters, { opacity: 0, duration: FADE, ease: 'power2.out' });
      gsap.set(fusion, { pointerEvents: 'auto' });
      gsap.to(fusion, { opacity: 1, duration: FADE, ease: 'power2.out' });
    } else {
      gsap.to(fusion, {
        opacity: 0,
        duration: FADE,
        ease: 'power2.out',
        onComplete: () => gsap.set(fusion, { pointerEvents: 'none' }),
      });
      gsap.to(letters, { opacity: 1, duration: FADE, ease: 'power2.out' });
      draggers.current.forEach((d) => d.enable());
      const map = svg.querySelector('feDisplacementMap');
      if (map) gsap.to(map, { attr: { scale: 0 }, duration: 0.45, ease: 'power2.out' });
    }
  };

  const toggleMode = useCallback(() => {
    setMode(modeRef.current === 'letters' ? 'fusion' : 'letters');
  }, []);

  const runAssembly = (letters: SVGGElement[]) => {
    const timeline = gsap.timeline();
    letters.forEach((node, index) => {
      const id = LETTER_ORDER[index];
      if (!id) return;
      const start = ASSEMBLY_START[id];
      timeline.fromTo(
        node,
        { x: start.x, y: start.y, rotation: start.rotation, opacity: 0 },
        { x: 0, y: 0, rotation: 0, opacity: 1, duration: 1.35, ease: ELASTIC },
        index * 0.075,
      );
    });
    return timeline;
  };

  useLayoutEffect(() => {
    const root = host.current;
    if (!root) return;
    root.innerHTML = markSvg;
    const svg = root.querySelector('svg');
    if (!svg) return;
    svgRef.current = svg;
    if (styles.markSvg) svg.classList.add(styles.markSvg);
    setReady(true);
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    const root = host.current;
    if (!svg || !root || !ready) return;

    let removeListeners = () => undefined;

    context.current = gsap.context(() => {
      const letters = letterNodes(svg);
      const fusion = svg.querySelector<SVGGElement>('#origin-fusion');
      const displacement = svg.querySelector('feDisplacementMap');

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, opacity: 1 });
        if (fusion) gsap.set(fusion, { opacity: 0, pointerEvents: 'none' });
        return;
      }

      gsap.set(letters, { transformOrigin: '50% 50%', transformBox: 'fill-box' });
      if (fusion) gsap.set(fusion, { opacity: 0, pointerEvents: 'none' });

      const assembly = runAssembly(letters);
      assembly.eventCallback('onComplete', () => {
        draggers.current.forEach((d) => d.kill());
        const next: Draggable[] = [];
        letters.forEach((node, index) => {
          const id = LETTER_ORDER[index];
          if (!id) throw new Error('Letter order mismatch');
          const dragState = { x: 0, y: 0 };

          const applyNeighbors = () => {
            letters.forEach((peer, peerIndex) => {
              const peerId = LETTER_ORDER[peerIndex];
              if (!peerId || peerId === id) return;
              const pull = neighborPull(id, dragState, peerId);
              gsap.set(peer, { x: pull.x, y: pull.y });
            });
          };

          const created = Draggable.create(node, {
            type: 'x,y',
            inertia: false,
            onDrag(this: Draggable) {
              dragState.x = this.x;
              dragState.y = this.y;
              applyNeighbors();
            },
            onDragEnd() {
              const peers = letters.filter((_, peerIndex) => LETTER_ORDER[peerIndex] !== id);
              gsap.to([node, ...peers], {
                x: 0,
                y: 0,
                duration: 0.85,
                ease: ELASTIC,
              });
            },
          })[0];
          if (created) {
            // Draggable.create returns instances typed loosely in @types/gsap.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- GSAP factory
            next.push(created);
          }
        });
        draggers.current = next;
      });

      const warpAt = (clientX: number, clientY: number, active: boolean) => {
        if (!displacement || modeRef.current !== 'fusion') return;
        const rect = svg.getBoundingClientRect();
        const nx = (clientX - rect.left) / rect.width - 0.5;
        const ny = (clientY - rect.top) / rect.height - 0.5;
        const scale = active ? Math.min(42, 12 + Math.hypot(nx, ny) * 55) : 0;
        gsap.to(displacement, {
          attr: { scale },
          duration: active ? 0.22 : 0.55,
          ease: active ? 'power2.out' : 'power3.out',
        });
      };

      const onPointerDown = (event: PointerEvent) => {
        if (modeRef.current !== 'fusion') return;
        if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId);
        warpAt(event.clientX, event.clientY, true);
      };
      const onPointerMove = (event: PointerEvent) => {
        if (modeRef.current !== 'fusion' || event.buttons === 0) return;
        warpAt(event.clientX, event.clientY, true);
      };
      const onPointerUp = (event: PointerEvent) => {
        warpAt(event.clientX, event.clientY, false);
      };

      fusion?.addEventListener('pointerdown', onPointerDown);
      fusion?.addEventListener('pointermove', onPointerMove);
      fusion?.addEventListener('pointerup', onPointerUp);
      fusion?.addEventListener('pointercancel', onPointerUp);

      let lastTap = 0;
      const onClick = (event: MouseEvent) => {
        const now = event.timeStamp;
        if (now - lastTap < 320) toggleMode();
        lastTap = now;
      };

      let pinchStart: number | null = null;
      const onWheel = (event: WheelEvent) => {
        if (!event.ctrlKey) return;
        event.preventDefault();
        if (event.deltaY < 0) setMode('fusion');
        else setMode('letters');
      };

      const onTouchMove = (event: TouchEvent) => {
        if (event.touches.length !== 2) return;
        const a = event.touches[0];
        const b = event.touches[1];
        if (!a || !b) return;
        const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pinchStart === null) {
          pinchStart = distance;
          return;
        }
        const ratio = distance / pinchStart;
        if (ratio < 0.92) setMode('fusion');
        if (ratio > 1.08) setMode('letters');
        pinchStart = distance;
      };
      const onTouchEnd = () => {
        pinchStart = null;
      };

      svg.addEventListener('click', onClick);
      svg.addEventListener('wheel', onWheel, { passive: false });
      svg.addEventListener('touchmove', onTouchMove, { passive: true });
      svg.addEventListener('touchend', onTouchEnd);

      removeListeners = () => {
        fusion?.removeEventListener('pointerdown', onPointerDown);
        fusion?.removeEventListener('pointermove', onPointerMove);
        fusion?.removeEventListener('pointerup', onPointerUp);
        fusion?.removeEventListener('pointercancel', onPointerUp);
        svg.removeEventListener('click', onClick);
        svg.removeEventListener('wheel', onWheel);
        svg.removeEventListener('touchmove', onTouchMove);
        svg.removeEventListener('touchend', onTouchEnd);
      };
    }, root);

    return () => {
      removeListeners();
      draggers.current.forEach((d) => d.kill());
      draggers.current = [];
      context.current?.revert();
      context.current = null;
    };
  }, [ready, reducedMotion, toggleMode]);

  return (
    <div className={styles.mark}>
      <button
        type="button"
        className={styles.markSurface}
        aria-label="HaunGo.net"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            const svg = svgRef.current;
            if (!svg) return;
            letterNodes(svg).forEach((node) => {
              gsap.set(node, { x: 0, y: 0, rotation: 0 });
            });
            const displacement = svg.querySelector('feDisplacementMap');
            if (displacement) gsap.set(displacement, { attr: { scale: 0 } });
            setMode('letters');
          }
          if (event.shiftKey && event.key === 'Enter') {
            event.preventDefault();
            toggleMode();
          }
        }}
      >
        <div ref={host} className={styles.markHost} />
      </button>
    </div>
  );
}
