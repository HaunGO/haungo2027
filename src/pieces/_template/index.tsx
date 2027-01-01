import type { PieceProps } from '../types';
import { Wordmark } from './Wordmark';
import styles from './styles.module.css';

/** The shell renders the page heading, so pieces never render an h1. */
export default function Piece({ reducedMotion }: PieceProps) {
  return (
    <div className={styles.scene} data-motion={reducedMotion ? 'reduce' : 'full'}>
      <Wordmark reducedMotion={reducedMotion} />
    </div>
  );
}
