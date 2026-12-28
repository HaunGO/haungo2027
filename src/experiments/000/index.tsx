import type { ExperimentProps } from '../types';
import { Lockup } from './Lockup';
import styles from './start.module.css';

/** 000 Start: spoken words fade in, letters gather, then the pointer can spread and close them. */
export default function Start({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world} data-motion={reducedMotion ? 'reduce' : 'full'}>
      <span className={styles.ripple} aria-hidden="true" />
      <Lockup reducedMotion={reducedMotion} />
      <p className={styles.hint}>
        <span className="sr-only">Move away from the center to spread the letters.</span>
        <svg className={styles.hintMap} viewBox="0 0 64 64" aria-hidden="true">
          <circle className={styles.hintRim} cx="32" cy="32" r="22" />
          <circle className={styles.hintRing} cx="32" cy="32" r="12" />
          <circle className={styles.hintPulse} cx="32" cy="32" r="22" />
          <circle className={styles.hintCore} cx="32" cy="32" r="3.5" />
          {[0, 90, 180, 270].map((angle) => (
            <g key={angle} transform={`rotate(${String(angle)} 32 32)`}>
              <path className={styles.hintTick} d="M28.5 5.5 32 2l3.5 3.5" />
            </g>
          ))}
        </svg>
      </p>
    </div>
  );
}
