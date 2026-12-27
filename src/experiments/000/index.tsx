import type { ExperimentProps } from '../types';
import { Lockup } from './Lockup';
import styles from './start.module.css';

/** 000 Start: spoken words fade in, letters gather, then the pointer can spread and close them. */
export default function Start({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world} data-motion={reducedMotion ? 'reduce' : 'full'}>
      <Lockup reducedMotion={reducedMotion} />
      <p className={styles.hint}>
        <span className="sr-only">Move left or right.</span>
        <svg className={styles.hintArrow} viewBox="0 0 28 12" aria-hidden="true">
          <path d="M9 1.5 2 6l7 4.5M2 6h24" />
        </svg>
        <svg className={styles.hintArrow} viewBox="0 0 28 12" aria-hidden="true">
          <path d="M19 1.5 26 6l-7 4.5M26 6H2" />
        </svg>
      </p>
    </div>
  );
}
