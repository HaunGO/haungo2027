import type { ExperimentProps } from '../types';
import { TypographyLockup } from './TypographyLockup';
import styles from './origin.module.css';

/** Georgia HAUNGO.net lockup with GSAP assembly and draggable letters. */
export default function Origin({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world}>
      <TypographyLockup reducedMotion={reducedMotion} />
    </div>
  );
}
