import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { createAssemblyTimeline } from './gsap/assembly';
import { createLetterDraggers, type LetterDraggers } from './gsap/drag';
import { registerOriginGsap } from './gsap/register';
import styles from './origin.module.css';
import {
  TYPO_ASSEMBLY_START,
  TYPO_LETTER_ORDER,
  neighborPull as typoNeighborPull,
} from './typographyMotion';

const TYPO_ASSEMBLY_MOTION = {
  order: TYPO_LETTER_ORDER,
  assemblyStart: TYPO_ASSEMBLY_START,
} as const;

registerOriginGsap();

const CAPITALS = ['H', 'A', 'U', 'N', 'G', 'O'] as const;

function letterNodes(root: HTMLElement) {
  return TYPO_LETTER_ORDER.map((id) => {
    const node = root.querySelector<HTMLElement>(`[data-letter="${id}"]`);
    if (!node) throw new Error(`Missing letter node ${id}`);
    return node;
  });
}

export function TypographyWordmark({ reducedMotion }: { reducedMotion: boolean }) {
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const draggersRef = useRef<LetterDraggers | null>(null);

  useGSAP(
    () => {
      const wordmark = wordmarkRef.current;
      if (!wordmark) return;

      draggersRef.current?.kill();
      draggersRef.current = null;
      delete wordmark.dataset.settled;

      const letters = letterNodes(wordmark);
      gsap.set(letters, { transformOrigin: '50% 50%' });

      const markSettled = () => {
        gsap.set(letters, { x: 0, y: 0, rotation: 0 });
        wordmark.dataset.settled = 'true';
      };

      const enableDrag = () => {
        draggersRef.current?.kill();
        draggersRef.current = createLetterDraggers(letters, {
          order: TYPO_LETTER_ORDER,
          neighborPull: (dragged, offset, letter) =>
            typoNeighborPull(
              dragged as (typeof TYPO_LETTER_ORDER)[number],
              offset,
              letter as (typeof TYPO_LETTER_ORDER)[number],
            ),
        });
        markSettled();
      };

      if (reducedMotion) {
        gsap.set(letters, { x: 0, y: 0, rotation: 0, opacity: 1 });
        enableDrag();
        return;
      }

      gsap.set(letters, { opacity: 0 });
      createAssemblyTimeline(letters, enableDrag, TYPO_ASSEMBLY_MOTION);
    },
    { scope: wordmarkRef, dependencies: [reducedMotion] },
  );

  return (
    <div ref={wordmarkRef} className={styles.wordmark} role="img" aria-label="HaunGo.net">
      <span className={styles.capitals} aria-hidden="true">
        {CAPITALS.map((char) => (
          <span key={char} className={styles.letter} data-letter={char}>
            {char}
          </span>
        ))}
      </span>
      <span className={styles.tld} aria-hidden="true">
        <span className={`${styles.letter} ${styles.dot}`} data-letter="dot">
          .
        </span>
        <span className={`${styles.letter} ${styles.net}`} data-letter="net">
          net
        </span>
      </span>
    </div>
  );
}
