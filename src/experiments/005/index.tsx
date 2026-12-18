import type { ExperimentProps } from '../types';
import styles from './styles.module.css';

/** The shell renders the page heading, so experiments never render an h1. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world} data-motion={reducedMotion ? 'reduce' : 'full'}>
      <p className={styles.mark}>HaunGo</p>
    </div>
  );
}
