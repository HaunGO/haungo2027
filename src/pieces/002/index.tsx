import type { PieceProps } from '../types';
import { Wordmark } from './Wordmark';
import styles from './piece.module.css';

/** Magnetic gold Georgia wordmark for 002 Golden. */
export default function Piece({ reducedMotion }: PieceProps) {
  return (
    <div className={styles.scene} data-stage>
      <Wordmark reducedMotion={reducedMotion} />
    </div>
  );
}
