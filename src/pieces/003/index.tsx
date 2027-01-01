import type { PieceProps } from '../types';
import { Wordmark } from './Wordmark';
import styles from './piece.module.css';

/** Pointer pixelation of the Georgia wordmark for 003 Pixel. */
export default function Piece({ reducedMotion }: PieceProps) {
  return (
    <div className={styles.scene}>
      <Wordmark reducedMotion={reducedMotion} />
    </div>
  );
}
