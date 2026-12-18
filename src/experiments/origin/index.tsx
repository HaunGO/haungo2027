import type { ExperimentProps } from '../types';
import { OriginSvgLockup } from './OriginSvgLockup';
import styles from './origin.module.css';

/** Font-independent Georgia HAUNGO.net paths with GSAP assembly, hover goo, and fusion. */
export default function Origin({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world}>
      <OriginSvgLockup reducedMotion={reducedMotion} />
    </div>
  );
}
