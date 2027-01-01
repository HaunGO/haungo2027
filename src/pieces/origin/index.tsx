import type { PieceProps } from '../types';
import { OriginSvgWordmark } from './OriginSvgWordmark';
import styles from './origin.module.css';

/** Font-independent Georgia HAUNGO.net paths with GSAP assembly, drag, and fusion. */
export default function Origin({ reducedMotion }: PieceProps) {
  return (
    <div className={styles.scene}>
      <OriginSvgWordmark reducedMotion={reducedMotion} />
    </div>
  );
}
