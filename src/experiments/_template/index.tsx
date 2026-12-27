import type { ExperimentProps } from '../types';
import { Lockup } from './Lockup';
import styles from './styles.module.css';

/** The shell renders the page heading, so experiments never render an h1. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world} data-motion={reducedMotion ? 'reduce' : 'full'}>
      <Lockup reducedMotion={reducedMotion} />
    </div>
  );
}
